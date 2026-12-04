import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
import test from 'node:test';
import { encodeHeightmap, decodeHeightmap } from '../src/core/height-codec.js';
import { loadHeightmap } from '../src/core/heightmap.js';

const base = 'https://example.test/game/assets/terrain';
const raw = Buffer.from([0, 0, 255, 255, 0, 128, 42, 0]);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const meta = { n: 2, height: { file: `height.${sha256(raw).slice(0, 16)}.gz`, encoding: 'row-delta-v1', sha256: sha256(raw) } };
const compressed = gzipSync(encodeHeightmap(raw, meta.n));

test('height codec preserves uint16 extremes, wrapped differences and row boundaries', () => {
  const values = [0, 65535, 0, 32768, 32767, 42, 65535, 0, 65534];
  const bytes = Buffer.alloc(values.length * 2);
  values.forEach((v, i) => bytes.writeUInt16LE(v, i * 2));
  // A non-aligned byte view must work too.
  const offset = Buffer.concat([Buffer.from([99]), bytes]).subarray(1);
  assert.deepEqual(Array.from(decodeHeightmap(encodeHeightmap(offset, 3), 3)), values);
});

test('height codec rejects invalid dimensions, length, magic and mismatched map size', () => {
  for (const n of [0, -1, 1.5, Infinity]) assert.throws(() => encodeHeightmap(raw, n));
  assert.throws(() => encodeHeightmap(raw, 3));
  const encoded = encodeHeightmap(raw, 2);
  assert.throws(() => decodeHeightmap(encoded.slice(1), 2));
  assert.throws(() => decodeHeightmap(encoded.slice(0, -1), 2));
  assert.throws(() => decodeHeightmap(encoded, 3));
  encoded[0] ^= 255;
  assert.throws(() => decodeHeightmap(encoded, 2));
});

test('height loader uses the gzip asset and returns the original height samples', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);
    return new Response(compressed);
  });
  assert.deepEqual(Array.from(await loadHeightmap(base, meta)), [0, 65535, 32768, 42]);
  assert.deepEqual(calls, [`${base}/${meta.height.file}`]);
});

test('height loader accepts gzip already decompressed by the HTTP server', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(gunzipSync(compressed)));
  assert.deepEqual(Array.from(await loadHeightmap(base, meta)), [0, 65535, 32768, 42]);
});

test('missing, corrupt, incompatible or stale compressed heights fall back to the raw asset', async (t) => {
  for (const scenario of ['missing', 'corrupt', 'dimensions', 'checksum']) {
    await t.test(scenario, async (t) => {
      const calls = [];
      t.mock.method(console, 'warn', () => {});
      t.mock.method(globalThis, 'fetch', async (url) => {
        calls.push(url);
        if (url.endsWith('height.u16')) return new Response(raw);
        if (scenario === 'missing') return new Response('', { status: 404 });
        if (scenario === 'corrupt') return new Response(compressed.subarray(0, 20));
        if (scenario === 'dimensions') return new Response(gzipSync(encodeHeightmap(Buffer.alloc(18), 3)));
        const stale = Buffer.from(raw);
        stale[0] = 1;
        return new Response(gzipSync(encodeHeightmap(stale, 2)));
      });
      assert.deepEqual(Array.from(await loadHeightmap(base, meta)), [0, 65535, 32768, 42]);
      assert.equal(calls.length, 2);
      assert.equal(calls[1], `${base}/height.u16`);
    });
  }
});

test('old browsers and unoptimized terrain request only the raw file', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => { calls.push(url); return new Response(raw); });
  await loadHeightmap(base, { n: 2 });
  const original = globalThis.DecompressionStream;
  try {
    globalThis.DecompressionStream = undefined;
    await loadHeightmap(base, meta);
  } finally {
    globalThis.DecompressionStream = original;
  }
  assert.deepEqual(calls, [`${base}/height.u16`, `${base}/height.u16`]);
});

test('raw height failures and truncated data produce a useful error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(loadHeightmap(base, { n: 2 }), /503/);
  t.mock.method(globalThis, 'fetch', async () => new Response(raw.subarray(0, 2)));
  await assert.rejects(loadHeightmap(base, { n: 2 }), /length|size/i);
});

test('committed optimized terrain exactly restores the original file and manifest hash', async () => {
  const root = new URL('../assets/terrain/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('meta.json', root), 'utf8'));
  const original = await readFile(new URL('height.u16', root));
  const zipped = await readFile(new URL(manifest.height.file, root));
  const decoded = decodeHeightmap(gunzipSync(zipped), manifest.n);
  assert.deepEqual(Buffer.from(decoded.buffer), original);
  assert.equal(sha256(original), manifest.height.sha256);
  assert.equal(manifest.height.file, `height.${sha256(original).slice(0, 16)}.gz`);
  assert.ok(zipped.length < gzipSync(original).length * 0.6, 'terrain transfer should be at least 40% smaller than ordinary gzip');
});
