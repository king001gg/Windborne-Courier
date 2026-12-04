import assert from 'node:assert/strict';
import test from 'node:test';
import { createAssetFetch } from '../src/core/cdn.js';

const site = 'https://owner.github.io/game/';
const asset = `${site}assets/terrain/height.u16`;
const rawBase = 'https://raw.githubusercontent.com/owner/game/main/assets/';
const reply = (request, text = 'asset', status = 200) => {
  const response = new Response(text, { status, headers: { 'Content-Type': 'application/octet-stream' } });
  Object.defineProperty(response, 'url', { value: request.url });
  return response;
};

test('Pages is preferred and response headers, URL and body remain usable', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => { calls.push(r); return reply(r); }, site);
  const response = await fetch(new URL(asset));
  assert.equal(await response.text(), 'asset');
  assert.equal(response.url, asset);
  assert.equal(response.headers.get('content-type'), 'application/octet-stream');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, asset);
});

test('rawassets prefers raw and a failed raw origin is avoided on subsequent requests', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    if (r.url.startsWith(rawBase)) throw new TypeError('network unavailable');
    return reply(r);
  }, `${site}?rawassets`);
  await (await fetch(asset)).text();
  await fetch(asset);
  assert.deepEqual(calls, [`${rawBase}terrain/height.u16`, asset, asset]);
});

test('HTTP server errors fall back to raw and the working origin is reused', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    return reply(r, 'asset', r.url.startsWith(site) ? 503 : 200);
  }, site);
  await fetch(asset);
  await fetch(`${site}assets/models/rider.glb`);
  assert.deepEqual(calls, [asset, `${rawBase}terrain/height.u16`, `${rawBase}models/rider.glb`]);
});

test('body failure after successful headers still retries the whole asset', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    if (r.url.startsWith(rawBase)) return reply(r, 'complete');
    return new Response(new ReadableStream({
      start(c) { c.enqueue(new Uint8Array([1, 2])); c.error(new TypeError('HTTP/2 stream reset')); },
    }));
  }, site);
  assert.equal(await (await fetch(asset)).text(), 'complete');
  assert.equal(calls.length, 2);
});

test('header timeout aborts the stalled connection and tries the other origin', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    if (r.url.startsWith(rawBase)) return reply(r);
    return new Promise((resolve, reject) => r.signal.addEventListener('abort', () => reject(r.signal.reason), { once: true }));
  }, site, { headersTimeoutMs: 20 });
  assert.equal(await (await fetch(asset)).text(), 'asset');
  assert.equal(calls.length, 2);
});

test('idle body timeout retries a response that stopped delivering bytes', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    if (r.url.startsWith(rawBase)) return reply(r);
    return new Response(new ReadableStream({
      start(c) { r.signal.addEventListener('abort', () => c.error(r.signal.reason), { once: true }); },
    }));
  }, site, { idleTimeoutMs: 20 });
  assert.equal(await (await fetch(asset)).text(), 'asset');
  assert.equal(calls.length, 2);
});

test('a progressing slow transfer can outlast its idle timeout', async () => {
  let calls = 0;
  const fetch = createAssetFetch(async () => {
    calls++;
    let index = 0;
    return new Response(new ReadableStream({
      async pull(c) {
        await new Promise((r) => setTimeout(r, 40));
        if (++index <= 5) c.enqueue(new Uint8Array([index]));
        else c.close();
      },
    }));
  }, site, { idleTimeoutMs: 150 });
  assert.deepEqual(Array.from(new Uint8Array(await (await fetch(asset)).arrayBuffer())), [1, 2, 3, 4, 5]);
  assert.equal(calls, 1);
});

test('Request init overrides, headers and cancellation are preserved on fallback', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => {
    calls.push(r);
    if (calls.length === 1) throw new TypeError('network unavailable');
    return reply(r);
  }, site);
  const source = new Request(asset, { headers: { 'X-Original': 'old' }, credentials: 'include' });
  await fetch(source, { headers: { 'X-Override': 'new' }, cache: 'no-store', referrerPolicy: 'no-referrer' });
  for (const r of calls) {
    assert.equal(r.headers.get('x-override'), 'new');
    assert.equal(r.headers.get('x-original'), null);
    assert.equal(r.cache, 'no-store');
    assert.equal(r.referrerPolicy, 'no-referrer');
  }
  assert.equal(calls[0].credentials, 'include');
  assert.equal(calls[1].credentials, 'omit');
});

test('caller cancellation does not trigger a fallback download', async () => {
  const controller = new AbortController();
  let calls = 0;
  const fetch = createAssetFetch(async (r) => {
    calls++;
    controller.abort(new DOMException('cancelled by caller', 'AbortError'));
    throw r.signal.reason;
  }, site);
  await assert.rejects(fetch(asset, { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(calls, 1);
});

test('missing optional assets do not globally switch the preferred origin', async () => {
  const calls = [];
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    return reply(r, 'asset', r.url === asset ? 404 : 200);
  }, site);
  await fetch(asset); // Present only in raw, e.g. a recently added optional model.
  await fetch(`${site}assets/models/tree.glb`);
  assert.equal(calls.at(-1), `${site}assets/models/tree.glb`);
});

test('both failed origins produce an actionable error', async () => {
  const fetch = createAssetFetch(async (r) => reply(r, 'not found', 404), site);
  await assert.rejects(fetch(asset), /404/);
});

test('unrelated URLs, non-GETs, directory probes and authenticated or partial requests pass through', async () => {
  const calls = [];
  const original = async (...args) => { calls.push(args); return new Response('untouched'); };
  const fetch = createAssetFetch(original, site);
  const inputs = [
    `${site}src/main.js`, 'https://other.test/assets/file.bin', `${site}assets/`,
    new Request(asset, { method: 'POST', body: 'save' }),
    new Request(asset, { headers: { Authorization: 'test-only' } }),
    new Request(asset, { headers: { Range: 'bytes=0-10' } }),
  ];
  for (const input of inputs) await fetch(input);
  inputs.forEach((input, i) => assert.equal(calls[i][0], input));
});

test('local and custom domains remain unchanged unless rawassets is explicitly requested', async () => {
  const original = async () => new Response('local');
  assert.equal(createAssetFetch(original, 'http://localhost:6280/'), original);
  assert.equal(createAssetFetch(original, 'https://game.example/'), original);
  const calls = [];
  const fetch = createAssetFetch(async (r) => { calls.push(r.url); return reply(r); }, 'http://localhost:6280/demo/?rawassets');
  await fetch('http://localhost:6280/demo/assets/test.bin');
  assert.deepEqual(calls, ['https://raw.githubusercontent.com/king001gg/Windborne-Courier/main/assets/test.bin']);
});

test('passing through an asset POST leaves its original request body readable', async () => {
  const source = new Request(asset, { method: 'POST', body: 'original body' });
  const fetch = createAssetFetch(async (input) => new Response(await input.text()), site);
  assert.equal(await (await fetch(source)).text(), 'original body');
});

test('a transient Pages timeout recovers on Pages when raw GitHub is blocked', async () => {
  const calls = [];
  let pagesAttempts = 0;
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    if (r.url.startsWith(rawBase)) throw new TypeError('Failed to fetch');
    if (++pagesAttempts === 1) {
      return new Promise((resolve, reject) => r.signal.addEventListener('abort', () => reject(r.signal.reason), { once: true }));
    }
    return reply(r, 'light texture recovered');
  }, site, { headersTimeoutMs: 20, retryDelayMs: 0 });
  const response = await fetch(`${site}assets/terrain/light.png`);
  assert.equal(await response.text(), 'light texture recovered');
  assert.equal(pagesAttempts, 2);
  assert.equal(calls.filter(url => url.startsWith(rawBase)).length, 1);
});

test('asset concurrency is bounded and waiting for a slot does not consume a request timeout', async () => {
  let active = 0, maximum = 0, calls = 0;
  const fetch = createAssetFetch(async (r) => {
    calls++;
    maximum = Math.max(maximum, ++active);
    await new Promise(resolve => setTimeout(resolve, 15));
    active--;
    return reply(r);
  }, site, { maxConcurrent: 2, headersTimeoutMs: 40 });
  await Promise.all(Array.from({ length: 12 }, (_, i) => fetch(`${site}assets/texture-${i}.webp`)));
  assert.equal(maximum, 2);
  assert.equal(calls, 12);
});

test('an unavailable raw origin is not repeatedly probed by later transient failures', async () => {
  const attempts = new Map();
  let rawCalls = 0;
  const fetch = createAssetFetch(async (r) => {
    if (r.url.startsWith(rawBase)) { rawCalls++; throw new TypeError('raw blocked'); }
    const count = (attempts.get(r.url) || 0) + 1;
    attempts.set(r.url, count);
    if (count === 1) throw new TypeError('temporary Pages reset');
    return reply(r);
  }, site, { retryDelayMs: 0 });
  await fetch(`${site}assets/one.bin`);
  await fetch(`${site}assets/two.bin`);
  assert.equal(rawCalls, 1);
  assert.equal(attempts.get(`${site}assets/two.bin`), 2);
});

test('cancelling a queued request does not start its download or block the next request', async () => {
  const controller = new AbortController();
  const calls = [];
  let releaseFirst;
  const fetch = createAssetFetch(async (r) => {
    calls.push(r.url);
    if (r.url.endsWith('first.bin')) await new Promise(resolve => { releaseFirst = resolve; });
    return reply(r);
  }, site, { maxConcurrent: 1 });
  const first = fetch(`${site}assets/first.bin`);
  await new Promise(resolve => setTimeout(resolve, 0));
  const cancelled = fetch(`${site}assets/cancelled.bin`, { signal: controller.signal });
  controller.abort();
  try {
    await assert.rejects(cancelled, { name: 'AbortError' });
  } finally {
    releaseFirst();
    await first;
  }
  await fetch(`${site}assets/last.bin`);
  assert.deepEqual(calls, [`${site}assets/first.bin`, `${site}assets/last.bin`]);
});

test('large binary ranges are assembled exactly and exposed as a complete 200 response', async () => {
  const source = new TextEncoder().encode('0123456789');
  const ranges = [];
  const fetch = createAssetFetch(async r => {
    const range = r.headers.get('range');
    ranges.push(range);
    const [, startText, endText] = /^bytes=(\d+)-(\d+)$/.exec(range);
    const start = Number(startText), end = Math.min(Number(endText), source.length - 1);
    return new Response(source.slice(start, end + 1), { status: 206, headers: {
      'Content-Range': `bytes ${start}-${end}/${source.length}`, ETag: '"stable"',
    } });
  }, site, { chunkBytes: 4 });
  const response = await fetch(asset);
  assert.equal(await response.text(), '0123456789');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-length'), '10');
  assert.equal(response.headers.get('content-range'), null);
  assert.deepEqual(ranges, ['bytes=0-3', 'bytes=4-7', 'bytes=8-11']);
});

test('a failed later range is retried without downloading completed ranges again', async () => {
  const offsets = [];
  let failed = false;
  const fetch = createAssetFetch(async r => {
    const [, lo, hi] = /^bytes=(\d+)-(\d+)$/.exec(r.headers.get('range'));
    const start = Number(lo), end = Math.min(Number(hi), 9);
    offsets.push(start);
    if (start === 4 && !failed) { failed = true; throw new TypeError('HTTP/2 stream reset'); }
    return new Response('0123456789'.slice(start, end + 1), { status: 206, headers: {
      'Content-Range': `bytes ${start}-${end}/10`, ETag: '"stable"',
    } });
  }, site, { chunkBytes: 4, retryDelayMs: 0 });
  assert.equal(await (await fetch(asset)).text(), '0123456789');
  assert.deepEqual(offsets, [0, 4, 4, 8]);
});

test('changed versions are never mixed while assembling ranges', async () => {
  let version = 1;
  const starts = [];
  const fetch = createAssetFetch(async r => {
    if (r.url.startsWith(rawBase)) throw new TypeError('raw unavailable');
    const [, lo, hi] = /^bytes=(\d+)-(\d+)$/.exec(r.headers.get('range'));
    const start = Number(lo), end = Math.min(Number(hi), 9);
    starts.push(start);
    if (start === 4) version = 2;
    const source = version === 1 ? 'abcdefghij' : '0123456789';
    return new Response(source.slice(start, end + 1), { status: 206, headers: {
      'Content-Range': `bytes ${start}-${end}/10`, ETag: `"v${version}"`,
    } });
  }, site, { chunkBytes: 4, retryDelayMs: 0 });
  assert.equal(await (await fetch(asset)).text(), '0123456789');
  assert.deepEqual(starts, [0, 4, 0, 4, 8]);
});
