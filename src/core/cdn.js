// Prefer Pages (same-origin, compressed and cached), with raw GitHub as a fallback for networks
// that interrupt large Pages responses. ?rawassets reverses that preference for diagnostics.
// Buffer each asset before returning it: an HTTP/2 failure can happen AFTER successful headers,
// and retrying only fetch() would miss it. Blobs avoid an extra contiguous byte-array allocation.
const FALLBACK_OWNER = 'king001gg';
const FALLBACK_REPO = 'Windborne-Courier';
const BRANCH = 'main';

export function createAssetFetch(fetchImpl, pageURL, {
  headersTimeoutMs = 60000, idleTimeoutMs = 60000, maxConcurrent = 4,
  maxRetries = 2, retryDelayMs = 750, onRetry = null,
} = {}) {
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
  let rawUnavailableUntil = 0;
  let active = 0;
  const waiting = [];
  if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1) throw new Error('Invalid asset concurrency limit');

  // Only active transfers use a timeout. Browser connection queues can otherwise consume an
  // entire short deadline before a texture even has a chance to send its request.
  function release() {
    const next = waiting.shift();
    if (!next) { active--; return; }
    next.signal.removeEventListener('abort', next.abort);
    next.resolve(release);
  }
  function acquire(signal) {
    if (signal.aborted) return Promise.reject(signal.reason);
    if (active < maxConcurrent) { active++; return Promise.resolve(release); }
    return new Promise((resolve, reject) => {
      const entry = { signal, resolve, abort: null };
      entry.abort = () => {
        const index = waiting.indexOf(entry);
        if (index !== -1) waiting.splice(index, 1);
        reject(signal.reason);
      };
      signal.addEventListener('abort', entry.abort, { once: true });
      waiting.push(entry);
    });
  }
  function waitForRetry(ms, signal) {
    if (signal.aborted) return Promise.reject(signal.reason);
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const abort = () => { clearTimeout(timer); reject(signal.reason); };
      const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
      signal.addEventListener('abort', abort, { once: true });
    });
  }
  const transient = error => error && (!error.status || error.status === 408 || error.status === 429 || error.status >= 500);

  async function download(request, url, raw, retry = false) {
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
        cache: retry && request.cache === 'default' ? 'reload' : request.cache,
        redirect: request.redirect,
        referrer: request.referrer,
        referrerPolicy: request.referrerPolicy,
        integrity: request.integrity,
        keepalive: request.keepalive,
        signal: controller.signal,
      });
      arm(raw ? Math.min(headersTimeoutMs, 10000) : headersTimeoutMs);
      const response = await fetchImpl(outgoing);
      if (!response.ok) {
        if (response.body) await response.body.cancel();
        throw Object.assign(new Error(`${url}: HTTP ${response.status}`), { status: response.status });
      }
      if (!response.body) return response;
      reader = response.body.getReader();
      const chunks = [];
      const idle = raw ? Math.min(idleTimeoutMs, 15000) : idleTimeoutMs;
      arm(idle);
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        arm(idle); // A progressing slow transfer has no fixed total deadline.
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
    const unlock = await acquire(request.signal);
    try {
      const first = preferred, second = first === 'pages' ? 'raw' : 'pages';
      const failures = [];
      let pagesFailure;
      for (const origin of [first, second]) {
        if (origin === 'raw' && Date.now() < rawUnavailableUntil) continue;
        try {
          const response = await download(request, urls[origin], origin === 'raw');
          // A missing optional file does not indicate an unhealthy origin.
          if (origin !== first && failures[0]?.status !== 404 && failures[0]?.status !== 410) preferred = origin;
          return response;
        } catch (error) {
          if (request.signal.aborted) throw request.signal.reason;
          failures.push(error);
          if (origin === 'pages') pagesFailure = error;
          else if (transient(error)) {
            rawUnavailableUntil = Date.now() + 60000;
            if (preferred === 'raw') preferred = 'pages';
          }
        }
      }
      // raw is blocked on some networks. A failed backup must not turn a temporary Pages
      // timeout/reset into a permanent boot failure; retry Pages with a fresh cache request.
      for (let attempt = 1; attempt <= maxRetries && transient(pagesFailure); attempt++) {
        if (onRetry) onRetry({ url: url.href, attempt, maxRetries });
        await waitForRetry(retryDelayMs * 2 ** (attempt - 1), request.signal);
        try {
          const response = await download(request, urls.pages, false, true);
          preferred = 'pages';
          return response;
        } catch (error) {
          if (request.signal.aborted) throw request.signal.reason;
          failures.push(error);
          pagesFailure = error;
        }
      }
      const reason = [...new Set(failures.map(error => error.message))].join('; ');
      throw Object.assign(new Error(`Unable to load ${url.href}: ${reason}`, { cause: failures.at(-1) }), { assetURL: url.href });
    } finally {
      unlock();
    }
  };
}

if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
  window.fetch = createAssetFetch(window.fetch.bind(window), window.location.href, {
    onRetry: detail => window.dispatchEvent(new CustomEvent('petalwake:asset-retry', { detail })),
  });
}
