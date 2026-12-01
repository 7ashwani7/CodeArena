import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { csrfProtection } from './middleware/csrf.js';
import { sanitizeRequestInputs } from './middleware/sanitize.js';
import { gzipJsonCompression, apiCacheHeaders } from './middleware/performance.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';

const app = express();

// Honor first reverse-proxy hop headers (X-Forwarded-For / X-Forwarded-Proto) in production
app.set('trust proxy', env.isProduction ? 1 : false);
app.disable('x-powered-by');

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    frameguard: { action: 'deny' }
  })
);

// Cross-Origin Resource Sharing with credentials for HTTP-only cookies
app.use(
  cors({
    origin(requestOrigin, callback) {
      if (!requestOrigin || env.ALLOWED_ORIGINS.includes(requestOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With', 'Accept']
  })
);

// Structured request logging
app.use(requestLogger);

// Strict body size limits (100kb) to safeguard against Denial of Service
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Cookie parsing with optional signing secret
app.use(cookieParser(env.COOKIE_SECRET));

// Defend against NoSQL operator injection ($-keys), prototype pollution, and null bytes
app.use(sanitizeRequestInputs);

// Compress eligible JSON responses and enforce endpoint Cache-Control headers
app.use(gzipJsonCompression);
app.use(apiCacheHeaders);

// Anti-CSRF protection for state-modifying requests
app.use(csrfProtection);

// General API rate limit against scraping/DoS
app.use('/api', apiRateLimiter);

// Friendly root endpoint for ping and health monitors
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    service: 'CodeArena API',
    health: '/api/health'
  });
});

// Root API Router
app.use('/api', apiRoutes);


// Fallback 404 handler for undefined endpoints
app.use(notFoundHandler);

// Centralized error handler
app.use(errorHandler);

export default app;
