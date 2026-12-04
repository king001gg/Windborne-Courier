// Lossless uint16 height transport: row deltas, zigzag, then low/high byte planes.
// The 8-byte header is "PWH1" followed by the map width (uint32 little-endian).
const MAGIC = 0x31485750;
const HEADER = 8;

function byteLength(size) {
  if (!Number.isInteger(size) || size < 1 || size > 65535) throw new Error('Invalid heightmap size');
  return size * size * 2;
}

export function encodeHeightmap(bytes, size) {
  const length = byteLength(size);
  if (bytes.byteLength !== length) throw new Error('Heightmap byte length does not match its size');
  const input = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = length / 2;
  const output = new Uint8Array(HEADER + length);
  const header = new DataView(output.buffer);
  header.setUint32(0, MAGIC, true);
  header.setUint32(4, size, true);
  for (let row = 0; row < count; row += size) {
    let previous = 0;
    for (let i = row; i < row + size; i++) {
      const value = input.getUint16(i * 2, true);
      const delta = ((value - previous) << 16) >> 16;
      const zigzag = ((delta << 1) ^ (delta >> 15)) & 65535;
      output[HEADER + i] = zigzag & 255;
      output[HEADER + count + i] = zigzag >>> 8;
      previous = value;
    }
  }
  return output;
}

export function decodeHeightmap(bytes, size) {
  const length = byteLength(size);
  if (bytes.byteLength !== HEADER + length) throw new Error('Encoded heightmap length does not match its size');
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint32(0, true) !== MAGIC || header.getUint32(4, true) !== size) {
    throw new Error('Unsupported heightmap encoding or size');
  }
  const count = length / 2;
  const output = new Uint16Array(count);
  for (let row = 0; row < count; row += size) {
    let previous = 0;
    for (let i = row; i < row + size; i++) {
      const zigzag = bytes[HEADER + i] | (bytes[HEADER + count + i] << 8);
      const delta = (zigzag >>> 1) ^ -(zigzag & 1);
      previous = (previous + delta) & 65535;
      output[i] = previous;
    }
  }
  return output;
}
