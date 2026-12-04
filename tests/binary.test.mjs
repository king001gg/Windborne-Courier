import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
import { loadBinary, loadModel } from '../src/core/binary.js';

const source = Buffer.from([0, 1, 255, 128, 33, 42]);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const packed = { file: `model.${hash(source).slice(0,16)}.glb.gz`, bytes: source.length, sha256: hash(source) };

test('packed binary bytes and already-decoded HTTP bodies restore exactly', async t => {
  for (const bytes of [gzipSync(source), source]) {
    t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
    assert.deepEqual(Buffer.from(await loadBinary('./assets/models/model.glb', packed)), source);
  }
});

test('missing, corrupt or checksum-mismatched packed data falls back to original bytes', async t => {
  t.mock.method(console, 'warn', () => {});
  for (const bad of [new Response('', { status:404 }), new Response('bad gzip'), new Response(gzipSync(Buffer.from([0,1,255,128,33,43])))]) {
    const paths=[];
    t.mock.method(globalThis, 'fetch', async url => { paths.push(url); return url.endsWith('.gz') ? bad : new Response(source); });
    assert.deepEqual(Buffer.from(await loadBinary('./assets/models/model.glb',packed)),source);
    assert.equal(paths.at(-1),'./assets/models/model.glb');
  }
});

test('GLTF transport preserves the native loader path and resource base', async t => {
  const loader={ loadAsync:async url=>({ method:'load',url }), parseAsync:async (bytes,base)=>({ method:'parse',bytes:bytes.byteLength,base }) };
  assert.equal((await loadModel(loader,'./assets/models/model.glb',{})).method,'load');
  t.mock.method(globalThis,'fetch',async()=>new Response(gzipSync(source)));
  assert.deepEqual(await loadModel(loader,'./assets/models/model.glb',{packed}),{method:'parse',bytes:source.length,base:'./assets/models/'});
});

test('all generated town and model archives restore their original files and SHA-256',async()=>{
  const root=new URL('../assets/',import.meta.url);
  const index=JSON.parse(await readFile(new URL('town/index.json',root),'utf8'));
  const records=index.towns.map(t=>({folder:'town',name:t.id,ext:'bin',packed:t.packed}));
  for(const file of await readdir(new URL('models/',root))) {
    if(!file.endsWith('.glb'))continue;
    const name=file.slice(0,-4),info=JSON.parse(await readFile(new URL(`models/${name}.json`,root),'utf8'));
    records.push({folder:'models',name,ext:'glb',packed:info.packed});
  }
  for(const r of records){
    const original=await readFile(new URL(`${r.folder}/${r.name}.${r.ext}`,root));
    const compressed=await readFile(new URL(`${r.folder}/${r.packed.file}`,root));
    assert.deepEqual(gunzipSync(compressed),original);
    assert.equal(hash(original),r.packed.sha256);
    assert.equal(original.length,r.packed.bytes);
    assert.ok(compressed.length<original.length);
  }
  assert.equal(records.length,9);
});
