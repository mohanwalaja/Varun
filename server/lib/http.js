import fs from 'node:fs';
import path from 'node:path';
import { ROOT, UPLOAD_DIR, BRAND_DIR } from '../config.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

export function mimeFor(file) {
  return MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

export class HttpError extends Error {
  constructor(status, message, code = null, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * 400 with an optional machine-readable code. `code` is what the frontend
 * switches on (`poster_not_rendered`, `caption_required`, …); `details` carries
 * any extra payload. Older call sites pass details as the second argument and
 * keep working because both are optional.
 */
export const badRequest = (msg, code = null, details = null) => new HttpError(400, msg, code || 'bad_request', details);
export const unauthorized = (msg = 'Authentication required') => new HttpError(401, msg, 'unauthorized');
export const forbidden = (msg = 'You do not have access to this action') => new HttpError(403, msg, 'forbidden');
export const notFound = (msg = 'Not found') => new HttpError(404, msg, 'not_found');
export const conflict = (msg, code = null, details = null) => new HttpError(409, msg, code || 'conflict', details);
export const tooMany = (msg) => new HttpError(429, msg, 'rate_limited');

/**
 * Resolve a public URL path ("/uploads/x.png") to an absolute path, refusing
 * traversal outside the public directory.
 */
export function resolvePublic(urlPath) {
  const clean = decodeURIComponent(String(urlPath || '')).split('?')[0];
  const normalised = path.normalize(clean).replace(/^([/\\])+/, '');
  const abs = path.resolve(ROOT, 'public', normalised);
  const publicRoot = path.resolve(ROOT, 'public');
  if (!abs.startsWith(publicRoot + path.sep) && abs !== publicRoot) return null;
  return abs;
}

export function sendFile(res, absPath, { cacheSeconds = 0, download = null } = {}) {
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  const stat = fs.statSync(absPath);
  res.setHeader('Content-Type', mimeFor(absPath));
  res.setHeader('Content-Length', String(stat.size));
  if (cacheSeconds > 0) {
    res.setHeader('Cache-Control', `public, max-age=${cacheSeconds}`);
  } else {
    res.setHeader('Cache-Control', 'no-cache');
  }
  if (download) {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${download.replace(/["\\]/g, '')}"`,
    );
  }
  fs.createReadStream(absPath).pipe(res);
}

export function assertPublicPath(urlPath, { allowBrand = true } = {}) {
  const abs = resolvePublic(urlPath);
  if (!abs) return null;
  const inUploads = abs.startsWith(path.resolve(UPLOAD_DIR));
  const inBrand = abs.startsWith(path.resolve(BRAND_DIR));
  if (inUploads || (allowBrand && inBrand)) return abs;
  return null;
}

/** Wrap an async route handler so rejections reach the error middleware. */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
