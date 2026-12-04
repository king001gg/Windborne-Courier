import { decodeHeightmap } from './height-codec.js';

async function fetchBytes(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
}

export async function loadHeightmap(base, meta) {
  const height = meta.height;
  if (height?.encoding === 'row-delta-v1' && typeof DecompressionStream === 'function') {
    try {
      if (!/^height\.[a-f0-9]{16}\.gz$/.test(height.file) || !/^[a-f0-9]{64}$/.test(height.sha256)) {
        throw new Error('Invalid compressed heightmap metadata');
      }
      let bytes = new Uint8Array(await fetchBytes(`${base}/${height.file}`));
      // Some hosts also send Content-Encoding: gzip for .gz files; fetch has already decoded those.
      if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      }
      const values = decodeHeightmap(bytes, meta.n);
      if (globalThis.crypto?.subtle) {
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', values.buffer));
        const hash = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
        if (hash !== height.sha256) throw new Error('Compressed heightmap checksum mismatch');
      }
      return values;
    } catch (error) {
      console.warn(`Compressed terrain unavailable; using original heights (${error.message})`);
    }
  }
  const buffer = await fetchBytes(`${base}/height.u16`);
  if (buffer.byteLength !== meta.n * meta.n * 2) throw new Error('Raw heightmap length does not match its size');
  return new Uint16Array(buffer);
}
