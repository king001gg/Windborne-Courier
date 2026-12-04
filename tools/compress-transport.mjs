#!/usr/bin/env node
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';

const assets = new URL('../assets/', import.meta.url);
let originalBytes = 0, packedBytes = 0;
async function pack(folder, name, extension) {
  const source = await readFile(new URL(`${folder}/${name}.${extension}`, assets));
  const sha256 = createHash('sha256').update(source).digest('hex');
  const zipped = gzipSync(source, { level: 9 });
  if (!gunzipSync(zipped).equals(source)) throw new Error(`Compression verification failed: ${name}`);
  const file = `${name}.${sha256.slice(0, 16)}.${extension}.gz`;
  await writeFile(new URL(`${folder}/${file}`, assets), zipped);
  originalBytes += source.length;
  packedBytes += zipped.length;
  console.log(`${folder}/${file}: ${source.length} -> ${zipped.length} bytes`);
  return { file, bytes: source.length, sha256 };
}
const townURL = new URL('town/index.json', assets);
const index = JSON.parse(await readFile(townURL, 'utf8'));
for (const town of index.towns) town.packed = await pack('town', town.id, 'bin');
await writeFile(townURL, JSON.stringify(index, null, 1));
for (const file of await readdir(new URL('models/', assets))) {
  if (!file.endsWith('.glb')) continue;
  const name = file.slice(0, -4), metaURL = new URL(`models/${name}.json`, assets);
  const info = JSON.parse(await readFile(metaURL, 'utf8'));
  info.packed = await pack('models', name, 'glb');
  await writeFile(metaURL, JSON.stringify(info, null, 1));
}
console.log(JSON.stringify({ originalBytes, packedBytes, savedBytes: originalBytes - packedBytes }));
