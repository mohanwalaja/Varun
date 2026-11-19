/**
 * Dependency-free image metadata probe: dimensions + format sniffing.
 * Used to validate uploads and to record real dimensions in the media table.
 */

export function sniff(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'jpg';
  if (buffer.subarray(0, 3).toString('ascii') === 'GIF') return 'gif';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  const head = buffer.subarray(0, 512).toString('utf8').trimStart();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'svg';
  return null;
}

export function dimensions(buffer, format = null) {
  const fmt = format || sniff(buffer);
  if (!fmt) return { width: null, height: null, format: null };
  try {
    if (fmt === 'png') {
      return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), format: fmt };
    }
    if (fmt === 'gif') {
      return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8), format: fmt };
    }
    if (fmt === 'jpg') {
      let i = 2;
      while (i < buffer.length - 9) {
        if (buffer[i] !== 0xff) {
          i += 1;
          continue;
        }
        const marker = buffer[i + 1];
        const len = buffer.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7), format: fmt };
        }
        i += 2 + len;
      }
      return { width: null, height: null, format: fmt };
    }
    if (fmt === 'webp') {
      const chunk = buffer.subarray(12, 16).toString('ascii');
      if (chunk === 'VP8X') {
        const w = 1 + buffer.readUIntLE(24, 3);
        const h = 1 + buffer.readUIntLE(27, 3);
        return { width: w, height: h, format: fmt };
      }
      if (chunk === 'VP8 ') {
        return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff, format: fmt };
      }
      if (chunk === 'VP8L') {
        const bits = buffer.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, format: fmt };
      }
      return { width: null, height: null, format: fmt };
    }
    if (fmt === 'svg') {
      const text = buffer.toString('utf8');
      const w = text.match(/width\s*=\s*"([\d.]+)/i);
      const h = text.match(/height\s*=\s*"([\d.]+)/i);
      return { width: w ? Math.round(Number(w[1])) : null, height: h ? Math.round(Number(h[1])) : null, format: fmt };
    }
  } catch {
    return { width: null, height: null, format: fmt };
  }
  return { width: null, height: null, format: fmt };
}

/** Decode a data URL safely. Returns { buffer, mime } or throws. */
export function decodeDataUrl(dataUrl, maxBytes = 25 * 1024 * 1024) {
  const m = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl || '').slice(0, 64));
  if (!m) throw Object.assign(new Error('Invalid image data URL'), { status: 400 });
  const prefix = String(dataUrl);
  const comma = prefix.indexOf(',');
  const buffer = Buffer.from(prefix.slice(comma + 1), 'base64');
  if (buffer.length > maxBytes) {
    throw Object.assign(new Error(`Image is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`), { status: 400 });
  }
  return { buffer, mime: m[1] };
}
