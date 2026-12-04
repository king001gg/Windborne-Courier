// Precompressed transport keeps gzip savings when Range requests require identity encoding.
export async function loadBinary(url, packed) {
  if (packed && typeof DecompressionStream === 'function') {
    try {
      if (!/^[\w-]+\.[a-f0-9]{16}\.(bin|glb)\.gz$/.test(packed.file)
        || !/^[a-f0-9]{64}$/.test(packed.sha256) || !Number.isSafeInteger(packed.bytes) || packed.bytes < 1) {
        throw new Error('Invalid packed asset metadata');
      }
      const path = url.slice(0, url.lastIndexOf('/') + 1) + packed.file;
      const response = await fetch(path);
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      let bytes = await response.arrayBuffer();
      const header = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
      if (header[0] === 0x1f && header[1] === 0x8b) {
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes = await new Response(stream).arrayBuffer();
      }
      if (bytes.byteLength !== packed.bytes) throw new Error('Packed asset length mismatch');
      if (globalThis.crypto?.subtle) {
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        const hex = Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
        if (hex !== packed.sha256) throw new Error('Packed asset checksum mismatch');
      }
      return bytes;
    } catch (error) {
      console.warn(`Packed asset unavailable; using original ${url} (${error.message})`);
    }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
}

export async function loadModel(loader, url, info) {
  if (!info.packed || typeof DecompressionStream !== 'function') return loader.loadAsync(url);
  return loader.parseAsync(await loadBinary(url, info.packed), url.slice(0, url.lastIndexOf('/') + 1));
}
