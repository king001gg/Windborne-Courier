// GitHub Pages serves this project's large assets over HTTP/2, which some networks break with
// net::ERR_HTTP2_PROTOCOL_ERROR (the page itself loads; the 30-70 MB terrain/town files do not).
// raw.githubusercontent.com serves the same files over a connection that works, so on a project
// Pages site route /<repo>/assets/... through the raw GitHub URL.
//
// The rewrite is installed before boot (main.js imports this file first). Only files under the
// site's own assets/ folder are affected; local development and other hosts keep the normal
// relative URLs. Add ?rawassets to force it on a local server (handy for testing the deployed
// asset path without a deploy).
//
// If a raw request fails outright, it falls back to the original URL so a network where raw is
// blocked still has a chance (small assets on Pages often work; the very large ones may not).
const FALLBACK_OWNER = 'king001gg';
const FALLBACK_REPO = 'Windborne-Courier';
const BRANCH = 'main';

(function installAssetProxy() {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  const forced = new URLSearchParams(location.search).has('rawassets');
  let owner = '', repo = '';
  if (location.hostname.endsWith('.github.io')) {
    owner = location.hostname.split('.')[0];
    repo = location.pathname.split('/')[1] || '';
  }
  if (!forced && !(owner && repo)) return;      // local server, custom domain, user Pages site
  if (!owner || !repo) { owner = FALLBACK_OWNER; repo = FALLBACK_REPO; }

  const basePath = new URL('./', location.href).pathname;       // /Windborne-Courier/
  const assetPrefix = `${basePath}assets/`;
  const rawBase = `https://raw.githubusercontent.com/${owner}/${repo}/${BRANCH}/assets/`;
  const origFetch = window.fetch.bind(window);

  const toRaw = (urlish) => {
    let u;
    try { u = new URL(urlish, location.href); } catch { return null; }
    if (u.origin !== location.origin || !u.pathname.startsWith(assetPrefix)) return null;
    if (u.pathname.endsWith('/')) return null;   // a directory probe (local dev only), not a file
    return rawBase + u.pathname.slice(assetPrefix.length) + u.search;
  };

  window.fetch = function assetFetch(input, init) {
    const isRequest = typeof Request !== 'undefined' && input instanceof Request;
    const url = isRequest ? input.url : input instanceof URL ? input.href : String(input);
    const raw = toRaw(url);
    if (!raw) return origFetch(input, init);

    const fallback = () => origFetch(input, init);
    if (isRequest) {
      // GLTFLoader/FileLoader hand fetch a Request; rebuild it for the raw origin (assets are GETs).
      let req;
      try {
        req = new Request(raw, {
          method: input.method,
          headers: input.headers,
          mode: 'cors',
          credentials: 'omit',
          cache: input.cache,
          redirect: input.redirect,
          referrer: input.referrer,
          integrity: input.integrity,
          signal: input.signal,
        });
      } catch {
        return fallback();
      }
      return origFetch(req).catch(fallback);
    }
    return origFetch(raw, init).catch(fallback);
  };
})();
