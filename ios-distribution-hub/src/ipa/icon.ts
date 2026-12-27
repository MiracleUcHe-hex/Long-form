import { crc32, deflateSync, inflateRawSync, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_DIMENSION = 2048;

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/**
 * Rewrites a PNG using only the chunks needed to draw it. Xcode ships icons in Apple's "CgBI"
 * variant (raw deflate, BGRA order) that only Safari can display, so those are converted too.
 * Returns null for anything unusual: an icon is decoration and never fails validation.
 */
export function normalizeIcon(png: Buffer): Buffer | null {
  try {
    if (!png.subarray(0, 8).equals(SIGNATURE)) return null;
    let apple = false;
    let header: Buffer | null = null;
    const keep: Buffer[] = [];
    const idat: Buffer[] = [];
    for (let at = 8; at + 12 <= png.length; ) {
      const length = png.readUInt32BE(at);
      const type = png.toString("latin1", at + 4, at + 8);
      const data = png.subarray(at + 8, at + 8 + length);
      if (data.length !== length) return null;
      if (type === "CgBI") apple = true;
      else if (type === "IHDR") header = data;
      else if (type === "PLTE" || type === "tRNS") keep.push(chunk(type, data));
      else if (type === "IDAT") idat.push(data);
      else if (type === "IEND") break;
      at += 12 + length;
    }
    if (!header || header.length !== 13 || idat.length === 0) return null;
    const width = header.readUInt32BE(0);
    const height = header.readUInt32BE(4);
    if (!width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION) return null;

    const limit = { maxOutputLength: (width * 8 + 1) * height + 64 };
    const body = Buffer.concat(idat);
    const pixels = apple ? inflateRawSync(body, limit) : inflateSync(body, limit);
    if (apple) {
      // Only 8-bit RGBA without interlacing is produced by Xcode.
      if (header[8] !== 8 || header[9] !== 6 || header[12] !== 0) return null;
      const stride = width * 4 + 1;
      if (pixels.length < stride * height) return null;
      // PNG filters work per channel, so swapping B and R is valid without unfiltering.
      for (let y = 0; y < height; y++) {
        for (let i = y * stride + 1; i < (y + 1) * stride; i += 4) {
          const blue = pixels[i];
          pixels[i] = pixels[i + 2];
          pixels[i + 2] = blue;
        }
      }
    }
    return Buffer.concat([SIGNATURE, chunk("IHDR", header), ...keep, chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
  } catch {
    return null;
  }
}
