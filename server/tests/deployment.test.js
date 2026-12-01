import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

describe('Phase 17: Production Configuration, CORS, Proxy Cookies, Health & Secret Hygiene', () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  it('rejects weak or default secrets at boot when NODE_ENV=production', async () => {
    process.env.NODE_ENV = 'production';
    process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/codearena';
    process.env.JWT_SECRET = 'short_secret';
    process.env.COOKIE_SECRET = 'valid_long_cookie_secret_at_least_32_chars_long';

    await expect(import('../src/config/env.js')).rejects.toThrow(/JWT_SECRET/);

    vi.resetModules();
    process.env.JWT_SECRET = 'valid_long_jwt_secret_at_least_32_characters_long';
    process.env.COOKIE_SECRET = 'dev_cookie_secret_change_in_prod';

    await expect(import('../src/config/env.js')).rejects.toThrow(/COOKIE_SECRET/);
  });

  it('supports multiple comma-separated CLIENT_ORIGIN values for CORS and production CSRF Origin enforcement', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_ORIGIN = 'https://codearena.vercel.app/, https://codearena-preview.vercel.app';
    process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/codearena';
    process.env.JWT_SECRET = 'prod_jwt_secret_value_minimum_32_characters_ok';
    process.env.COOKIE_SECRET = 'prod_cookie_secret_value_minimum_32_chars_ok';

    const { default: prodApp } = await import('../src/app.js');
    const { env } = await import('../src/config/env.js');

    expect(env.ALLOWED_ORIGINS).toEqual([
      'https://codearena.vercel.app',
      'https://codearena-preview.vercel.app'
    ]);

    // Allowlisted preview origin receives Access-Control-Allow-Origin + credentials
    const allowedCors = await request(prodApp)
      .get('/api/health')
      .set('Origin', 'https://codearena-preview.vercel.app')
      .expect(200);
    expect(allowedCors.headers['access-control-allow-origin']).toBe(
      'https://codearena-preview.vercel.app'
    );
    expect(allowedCors.headers['access-control-allow-credentials']).toBe('true');

    // Unlisted origin receives NO Access-Control-Allow-Origin header
    const blockedCors = await request(prodApp)
      .get('/api/health')
      .set('Origin', 'https://evil-attacker.example.com')
      .expect(200);
    expect(blockedCors.headers['access-control-allow-origin']).toBeUndefined();

    // Cross-origin POST from unlisted origin is blocked by production CSRF origin guard
    const csrfOriginBlock = await request(prodApp)
      .post('/api/auth/logout')
      .set('Origin', 'https://evil-attacker.example.com')
      .set('X-Requested-With', 'XMLHttpRequest')
      .expect(403);
    expect(csrfOriginBlock.body.error.code).toBe('CSRF_INVALID_ORIGIN');

    // Verify health payload checks Judge0 readiness safely without exposing secret values
    expect(allowedCors.body.data).toHaveProperty('codeExecutionConfigured');
    expect(typeof allowedCors.body.data.codeExecutionConfigured).toBe('boolean');
    expect(JSON.stringify(allowedCors.body)).not.toContain('JWT_SECRET');
  });

  it('sets Secure, HttpOnly, SameSite=None cookies in production behind HTTPS reverse proxy (Render)', async () => {
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_ORIGIN = 'https://codearena.vercel.app';
    process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/codearena';
    process.env.JWT_SECRET = 'prod_jwt_secret_value_minimum_32_characters_ok';
    process.env.COOKIE_SECRET = 'prod_cookie_secret_value_minimum_32_chars_ok';

    const { default: prodApp } = await import('../src/app.js');

    // Hitting GET /api/health with X-Forwarded-Proto: https issues CSRF cookie with Secure & SameSite=None
    const res = await request(prodApp)
      .get('/api/health')
      .set('X-Forwarded-Proto', 'https')
      .set('Origin', 'https://codearena.vercel.app')
      .expect(200);

    const setCookies = res.headers['set-cookie'] || [];
    const csrfCookie = setCookies.find((c) => c.startsWith('codearena_csrf='));
    expect(csrfCookie).toBeDefined();
    expect(csrfCookie).toContain('Secure');
    expect(csrfCookie).toContain('SameSite=None');
  });

  it('validates deployment manifests and ensures built frontend assets never contain backend secret keys', () => {
    const rootVercel = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    const clientVercel = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, 'client/vercel.json'), 'utf8')
    );

    for (const cfg of [rootVercel, clientVercel]) {
      const apiRewrite = cfg.rewrites.find((r) => r.source === '/api/:path*');
      const spaRewrite = cfg.rewrites.find((r) => r.source === '/(.*)');
      expect(apiRewrite).toBeDefined();
      expect(apiRewrite.destination).toMatch(/^https:\/\/.+\/api\/:path\*$/);
      expect(spaRewrite).toEqual({ source: '/(.*)', destination: '/index.html' });
    }

    const clientEnvExample = fs.readFileSync(path.join(ROOT_DIR, 'client/.env.example'), 'utf8');
    const activeClientVars = clientEnvExample
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.trim().startsWith('#'));
    expect(activeClientVars).toEqual(['VITE_API_BASE_URL=http://localhost:5000/api']);

    const distAssetsDir = path.join(ROOT_DIR, 'client/dist/assets');
    if (fs.existsSync(distAssetsDir)) {
      const jsFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
      for (const file of jsFiles) {
        const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
        expect(content).not.toContain('JUDGE0_API_KEY');
        expect(content).not.toContain('JWT_SECRET');
        expect(content).not.toContain('COOKIE_SECRET');
        expect(content).not.toContain('MONGODB_URI');
      }
    }
  });
});
