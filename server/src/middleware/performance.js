import zlib from 'node:zlib';
import { AUTH_COOKIE_NAME } from '../utils/token.js';

const MIN_GZIP_BYTES = 1024;

/**
 * Zero-dependency gzip compression middleware for JSON payloads >= 1 KB
 * when the client supports gzip encoding.
 */
export function gzipJsonCompression(req, res, next) {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!/\bgzip\b/i.test(acceptEncoding)) {
    return next();
  }

  const originalJson = res.json.bind(res);
  res.json = function compressedJson(body) {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return originalJson(body);
    }

    const serialized = JSON.stringify(body);
    if (!serialized || Buffer.byteLength(serialized, 'utf-8') < MIN_GZIP_BYTES) {
      return originalJson(body);
    }

    const gzipped = zlib.gzipSync(serialized);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding, Cookie');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Length', gzipped.length);
    return res.send(gzipped);
  };

  next();
}

/**
 * Applies explicit HTTP Cache-Control headers per endpoint sensitivity:
 * - Private/auth/admin/submission endpoints: no-store
 * - Unauthenticated public problem catalog/detail GETs: short cache with stale-while-revalidate
 */
export function apiCacheHeaders(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Cache-Control', 'no-store');
    return next();
  }

  const path = req.originalUrl || req.path || '';
  const hasSessionCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME] || req.headers.authorization);
  const isPrivatePath =
    path.startsWith('/api/auth') ||
    path.startsWith('/api/admin') ||
    path.startsWith('/api/problems/admin') ||
    path.startsWith('/api/users/me') ||
    path.startsWith('/api/submissions');

  if (isPrivatePath || hasSessionCookie) {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Vary', 'Accept-Encoding, Cookie');
  } else if (path.startsWith('/api/problems')) {
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.setHeader('Vary', 'Accept-Encoding, Cookie');
  } else {
    res.setHeader('Cache-Control', 'no-cache');
  }

  next();
}
