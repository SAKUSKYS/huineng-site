import { crc32 } from 'node:zlib'

// Check the container without decoding untrusted pixels in the Node process.
// Only static formats have a public MIME type. Never infer one from a filename.
function png(bytes) {
  if (!bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return
  let size, data = 0
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset)
    const end = offset + 12 + length
    if (end > bytes.length || crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) return
    const name = bytes.toString('latin1', offset + 4, offset + 8)
    if (offset === 8) {
      if (name !== 'IHDR' || length !== 13) return
      size = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
    } else if (['IHDR', 'acTL', 'fcTL', 'fdAT'].includes(name)) return
    else if (name === 'IDAT') data += length
    else if (name === 'IEND') return end === bytes.length && !length && data ? size : undefined
    offset = end
  }
}

function jpeg(bytes) {
  if (bytes.length < 16 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return
  let size
  for (let offset = 2; offset + 4 < bytes.length;) {
    if (bytes[offset++] !== 0xff) return
    while (bytes[offset] === 0xff) offset++
    if (offset + 3 > bytes.length) return
    const marker = bytes[offset++]
    const length = bytes.readUInt16BE(offset)
    if (length < 2 || offset + length >= bytes.length - 2) return
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (size || length < 11 || length !== 8 + 3 * bytes[offset + 7]) return
      size = [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)]
    } else if (marker === 0xda) {
      if (length >= 8 && length === 6 + 2 * bytes[offset + 2]) return size
      return
    }
    offset += length
  }
}

function webp(bytes) {
  if (bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP' ||
      bytes.readUInt32LE(4) + 8 !== bytes.length) return
  let size, canvas
  for (let offset = 12; offset < bytes.length;) {
    if (offset + 8 > bytes.length) return
    const name = bytes.toString('latin1', offset, offset + 4)
    const n = bytes.readUInt32LE(offset + 4)
    const start = offset + 8
    if (start + n + (n % 2) > bytes.length || name === 'ANIM' || name === 'ANMF') return
    if (name === 'VP8X') {
      if (offset !== 12 || n !== 10 || (bytes[start] & 2)) return
      canvas = [1 + bytes.readUIntLE(start + 4, 3), 1 + bytes.readUIntLE(start + 7, 3)]
    } else if (name === 'VP8 ') {
      if (size || n <= 10 || (bytes[start] & 1) || bytes.readUIntBE(start + 3, 3) !== 0x9d012a) return
      size = [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff]
    } else if (name === 'VP8L') {
      if (size || n <= 5 || bytes[start] !== 0x2f) return
      const bits = bytes.readUInt32LE(start + 1)
      size = [1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)]
    } else if (!canvas) return
    offset = start + n + (n % 2)
  }
  if (canvas && (!size || canvas[0] !== size[0] || canvas[1] !== size[1])) return
  return size
}

export const formats = new Map([['image/png', png], ['image/jpeg', jpeg], ['image/webp', webp]])
export function validImage(type, bytes) {
  const [width, height] = formats.get(type)?.(bytes) || []
  return width > 0 && height > 0 && width <= 8192 && height <= 8192 && width * height <= 24_000_000
}
