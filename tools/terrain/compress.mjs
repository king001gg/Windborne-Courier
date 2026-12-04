#!/usr/bin/env node
// Run after terrain/town baking. No npm install or build step is needed to play.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { encodeHeightmap, decodeHeightmap } from '../../src/core/height-codec.js';

const directory = new URL('../../assets/terrain/', import.meta.url);
const metaURL = new URL('meta.json', directory);
const metaText = await readFile(metaURL, 'utf8');
const meta = JSON.parse(metaText);
const source = await readFile(new URL('height.u16', directory));
const sha256 = createHash('sha256').update(source).digest('hex');
const encoded = encodeHeightmap(source, meta.n);
const restored = decodeHeightmap(encoded, meta.n);
if (!Buffer.from(restored.buffer).equals(source)) throw new Error('Heightmap round-trip verification failed');
const zipped = gzipSync(encoded, { level: 9 });
const file = `height.${sha256.slice(0, 16)}.gz`;
// Publish the manifest only after the corresponding immutable asset is present.
await writeFile(new URL(file, directory), zipped);
const height = { file, encoding: 'row-delta-v1', sha256 };
const entry = `"height": ${JSON.stringify(height, null, 1).replace(/\n/g, '\n ')}`;
// Keep the bake's numeric spelling and formatting intact; only update this flat generated entry.
let updated;
if (Object.hasOwn(meta, 'height')) {
  const pattern = /"height"\s*:\s*\{[^{}]*\}/g;
  if ([...metaText.matchAll(pattern)].length !== 1) throw new Error('Ambiguous compressed heightmap metadata');
  updated = metaText.replace(pattern, () => entry);
} else {
  const end = metaText.lastIndexOf('}');
  updated = `${metaText.slice(0, end).trimEnd()},\n ${entry}\n}${metaText.slice(end + 1)}`;
}
if (JSON.stringify(JSON.parse(updated)) !== JSON.stringify({ ...meta, height })) throw new Error('Metadata update verification failed');
await writeFile(metaURL, updated);
console.log(`${file}: ${source.length.toLocaleString('en-US')} -> ${zipped.length.toLocaleString('en-US')} bytes (lossless, SHA-256 verified)`);
