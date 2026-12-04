// Prefer Pages (same-origin, compressed and cached), with raw GitHub as a fallback for networks
// that interrupt large Pages responses. ?rawassets reverses that preference for diagnostics.
// Buffer each asset before returning it: an HTTP/2 failure can happen AFTER successful headers,
// and retrying only fetch() would miss it. Blobs avoid an extra contiguous byte-array allocation.
const FALLBACK_OWNER = 'king001gg';
const FALLBACK_REPO = 'Windborne-Courier';
const BRANCH = 'main';

export function createAssetFetch(fetchImpl, pageURL, { headersTimeoutMs = 8000, idleTimeoutMs = 15000 } = {}) {
  const page = new URL(pageURL);
  const forced = page.searchParams.has('rawassets');
  const isPages = page.hostname.endsWith('.github.io');
  let owner = isPages ? page.hostname.split('.')[0] : '';
  let repo = isPages ? page.pathname.split('/')[1] : '';
  if (!forced && !(owner && repo)) return fetchImpl;
  if (!owner || !repo) { owner = FALLBACK_OWNER; repo = FALLBACK_REPO; }

  const assetPrefix = `${new URL('./', page).pathname}assets/`;
  const rawBase = `https://raw.githubusercontent.com/${owner}/${repo}/${BRANCH}/assets/`;
  let preferred = forced ? 'raw' : 'pages';

  async function download(request, url, raw) {
    if (request.signal.aborted) throw request.signal.reason;
    const controller = new AbortController();
    const onAbort = () => controller.abort(request.signal.reason);
    request.signal.addEventListener('abort', onAbort, { once: true });
    let timer, reader;
    const arm = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(new DOMException('Asset connection timed out', 'TimeoutError')), ms);
    };
    try {
      const outgoing = new Request(url, {
        method: request.method,
        headers: request.headers,
        mode: raw ? 'cors' : request.mode,
        credentials: raw ? 'omit' : request.credentials,
        cache: request.cache,
        redirect: request.redirect,
        referrer: request.referrer,
        referrerPolicy: request.referrerPolicy,
        integrity: request.integrity,
        keepalive: request.keepalive,
        signal: controller.signal,
      });
      arm(headersTimeoutMs);
      const response = await fetchImpl(outgoing);
      if (!response.ok) {
        if (response.body) await response.body.cancel();
        throw Object.assign(new Error(`${url}: HTTP ${response.status}`), { status: response.status });
      }
      if (!response.body) return response;
      reader = response.body.getReader();
      const chunks = [];
      arm(idleTimeoutMs);
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        arm(idleTimeoutMs); // A progressing slow transfer has no fixed total deadline.
      }
      const result = new Response(new Blob(chunks), {
        status: response.status, statusText: response.statusText, headers: response.headers,
      });
      // Retain the native response's origin metadata for loader diagnostics.
      for (const name of ['url', 'redirected', 'type']) Object.defineProperty(result, name, { value: response[name] });
      return result;
    } catch (error) {
      controller.abort(error);
      if (reader) await reader.cancel(error).catch(() => {});
      throw error;
    } finally {
      clearTimeout(timer);
      request.signal.removeEventListener('abort', onAbort);
      if (reader) reader.releaseLock();
    }
  }

  return async function assetFetch(input, init) {
    const isRequest = input instanceof Request;
    let url;
    try { url = new URL(isRequest ? input.url : input, page); } catch { return fetchImpl(input, init); }
    if (url.origin !== page.origin || !url.pathname.startsWith(assetPrefix) || url.pathname.endsWith('/')) {
      return fetchImpl(input, init);
    }
    // Constructing a Request from a POST transfers its body, even if we later pass it through.
    const method = String(init?.method ?? (isRequest ? input.method : 'GET')).toUpperCase();
    if (method !== 'GET') return fetchImpl(input, init);
    const request = isRequest ? new Request(input, init) : new Request(url, init);
    // Never replay writes, partial responses, opaque requests or authentication to another origin.
    if (request.mode === 'no-cors' || request.cache === 'only-if-cached'
      || request.headers.has('range') || request.headers.has('authorization') || request.headers.has('cookie')) {
      return fetchImpl(input, init);
    }
    const urls = { pages: url.href, raw: rawBase + url.pathname.slice(assetPrefix.length) + url.search };
    const first = preferred, second = first === 'pages' ? 'raw' : 'pages';
    let failure;
    try {
      return await download(request, urls[first], first === 'raw');
    } catch (error) {
      if (request.signal.aborted) throw request.signal.reason;
      failure = error;
    }
    try {
      const response = await download(request, urls[second], second === 'raw');
      // A missing optional file is not evidence that the whole origin is unhealthy.
      if (failure.status !== 404 && failure.status !== 410 && preferred === first) preferred = second;
      return response;
    } catch (error) {
      if (request.signal.aborted) throw request.signal.reason;
      throw new Error(`Unable to load ${url.href}: ${failure.message}; ${error.message}`, { cause: error });
    }
  };
}

if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
  window.fetch = createAssetFetch(window.fetch.bind(window), window.location.href);
}
