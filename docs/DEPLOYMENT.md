# CodeArena Production Deployment Guide

This document describes the production architecture, configuration, security controls, build commands, and verification checklist for deploying CodeArena across **Vercel** (Frontend), **Render** (Backend API), **MongoDB Atlas** (Database), and **Judge0 CE** (Code Execution Sandbox).

> [!IMPORTANT]
> **Cloud Deployment Status:** All deployment configurations (`vercel.json`, `client/vercel.json`, `render.yaml`, `.env.example` templates), production boot validation, CORS/CSRF multi-origin guards, `trust proxy` cookie flags, production Vite build (`client/dist`), and local `NODE_ENV=production` API + SPA verification checks have been tested locally. Live cloud deployment to external Vercel, Render, and MongoDB Atlas accounts must be executed and smoke-tested from your provisioned cloud accounts before declaring a live deployment complete.

---

## 1. Production Architecture

```text
Browser (HTTPS)
   │
   ├──► Vercel Edge Network (React + Vite SPA in client/dist)
   │       ├── Static routes & deep links (/* -> /index.html)
   │       └── Same-origin API proxy rewrite (/api/:path* -> Render /api/:path*)
   │
   └──► Render Web Service (Express API, NODE_ENV=production, trust proxy = 1)
           ├──► MongoDB Atlas (M0/Dedicated Cluster via mongodb+srv://)
           └──► Judge0 CE (RapidAPI or self-hosted Docker CE, server-side only)
```

### Key Design Decisions

1. **Same-Origin `/api` Proxy on Vercel (Recommended):**
   By default, [client/src/services/api.js](../client/src/services/api.js) sends API requests to `/api`. Both [vercel.json](../vercel.json) and [client/vercel.json](../client/vercel.json) proxy `/api/:path*` to the Render backend (`https://codearena-roco.onrender.com/api/:path*` — update this destination URL if your Render service name differs).
   - **Benefit:** Browser requests stay same-origin (`https://<your-app>.vercel.app/api/...`), avoiding third-party cookie restrictions in Safari ITP and Chrome while keeping CORS/CSRF enforcement intact.
   - **Alternative (Direct Cross-Origin):** Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api` on Vercel and include your exact Vercel domain(s) in `CLIENT_ORIGIN` on Render. The backend configures `HttpOnly; Secure; SameSite=None` cookies behind `trust proxy` (`app.set('trust proxy', 1)`).

2. **Strict Separation of Secrets:**
   All database credentials (`MONGODB_URI`), signing keys (`JWT_SECRET`, `COOKIE_SECRET`), and judging credentials (`JUDGE0_API_KEY`) reside **only** in Render server environment variables. No secrets may ever be prefixed with `VITE_` or stored in Vercel frontend environment settings.

---

## 2. Environment Variables Reference

### Backend (Render Web Service)

Reference template: [server/.env.example](../server/.env.example)

| Variable | Required in Production | Example / Format | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `production` | Enables strict secret checks, `trust proxy`, `Secure; SameSite=None` cookies, `base64_encoded=true` Judge0 payloads, and error-stack redaction. |
| `PORT` | Yes (Render default) | `10000` | Configured in [render.yaml](../render.yaml). |
| `CLIENT_ORIGIN` | Yes | `https://codearena.vercel.app` | Exact frontend origin(s), comma-separated, without trailing slashes (e.g., `https://app.example.com,https://preview.example.com`). Parsed into `env.ALLOWED_ORIGINS` for CORS and CSRF validation. |
| `MONGODB_URI` | Yes | `mongodb+srv://user:pass@cluster.mongodb.net/codearena?retryWrites=true&w=majority` | Server fails fast at startup if omitted in production. Surrounding quotes or accidental `MONGODB_URI=` prefixes are safely stripped by `sanitizeMongoUri`. |
| `JWT_SECRET` | Yes | >= 32 random chars | Server refuses to boot if missing, `< 32` characters, or equal to dev fallback. Auto-generated in [render.yaml](../render.yaml). |
| `COOKIE_SECRET` | Yes | >= 32 random chars | Server refuses to boot if missing, `< 32` characters, or equal to dev fallback. Auto-generated in [render.yaml](../render.yaml). |
| `JUDGE0_API_URL` | Yes (for Run/Submit) | `https://judge0-ce.p.rapidapi.com` or self-hosted URL | Must not be set in frontend variables. |
| `JUDGE0_API_KEY` | Yes (for RapidAPI / auth CE) | `<server-secret>` | Sent as `X-RapidAPI-Key` (when `JUDGE0_API_HOST` is set) or `X-Auth-Token` (when self-hosted without `JUDGE0_API_HOST`). |
| `JUDGE0_API_HOST` | Conditional | `judge0-ce.p.rapidapi.com` | Required for RapidAPI; defaults automatically in [env.js](../server/src/config/env.js) when `JUDGE0_API_URL` contains `rapidapi.com`. |

### Frontend (Vercel Project)

Reference template: [client/.env.example](../client/.env.example)

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No (Recommended unset or `/api`) | `/api` | Leave unset or `/api` when using Vercel `/api/:path*` proxy rewrites. Set to `https://<your-render-service>.onrender.com/api` only if calling Render directly. |

> [!CAUTION]
> Never set `JWT_SECRET`, `COOKIE_SECRET`, `MONGODB_URI`, or `JUDGE0_API_KEY` in Vercel or any `VITE_*` variable. The automated test suite in [deployment.test.js](../server/tests/deployment.test.js) scans compiled `client/dist/assets/*.js` bundles to verify zero server secrets are embedded.

---

## 3. Database Setup (MongoDB Atlas)

1. **Create Cluster:**
   - Provision a MongoDB Atlas cluster (M0 Free or Dedicated tier) in an AWS region close to your Render service (e.g., `us-west-2` Oregon to align with `region: oregon` in [render.yaml](../render.yaml)).
2. **Create Database User:**
   - Under **Database Access**, create a dedicated user with **Read and write to any database** (or scoped to the `codearena` database).
   - URL-encode special characters in the password if constructing `MONGODB_URI` manually.
3. **Configure Network Access:**
   - Under **Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` if using dynamic Render egress IPs on Free/Starter plans, relying on TLS encryption and strong Atlas credentials).
4. **Startup Indexing & Connection Pooling:**
   - [server/src/config/db.js](../server/src/config/db.js) connects with `serverSelectionTimeoutMS: 10000`, `maxPoolSize: 10`, and `autoIndex: false` in production, then triggers non-blocking `model.createIndexes()` across registered Mongoose models after connecting.
5. **Initial Problem Catalog & Admin Provisioning:**
   After setting `MONGODB_URI` in a secure local shell or Render one-off shell:
   ```bash
   # Seed initial problems (skip if database already populated)
   npm run seed

   # Create or promote an administrator account securely (password >= 8 chars)
   npm run create-admin -- --email admin@yourdomain.com --username sysadmin --password "<StrongAdminPassword>" --name "CodeArena Admin"
   ```

---

## 4. Backend Deployment (Render)

### Option A: Blueprint Deploy (`render.yaml`)

The repository includes [render.yaml](../render.yaml) configured for Render:
- **Service Type:** `web` (`node`, `plan: free`, `region: oregon`)
- **Root Directory:** `server`
- **Build Command:** `npm ci || npm install`
- **Start Command:** `npm start` (`node src/server.js`)
- **Health Check Path:** `/api/health`
- **Preconfigured Vars:** `NODE_ENV=production`, `PORT=10000`, and `generateValue: true` for `JWT_SECRET` and `COOKIE_SECRET`.

In the Render Dashboard:
1. Click **New + -> Blueprint** and select the CodeArena repository.
2. Fill in the prompted `sync: false` secrets: `CLIENT_ORIGIN`, `MONGODB_URI`, `JUDGE0_API_URL`, `JUDGE0_API_KEY`, and (if using RapidAPI) `JUDGE0_API_HOST`.
3. Deploy and note the live Render URL (e.g., `https://codearena-api.onrender.com`).

### Option B: Manual Web Service Setup

1. Click **New + -> Web Service** -> connect repository.
2. Set **Root Directory** to `server`.
3. Set **Build Command** to `npm ci || npm install`.
4. Set **Start Command** to `npm start`.
5. Set **Health Check Path** to `/api/health`.
6. Add all required backend environment variables listed in Section 2.

---

## 5. Frontend Deployment (Vercel)

Both monorepo-root deployment and `client`-directory deployment are supported:

- **Monorepo Root (Default — uses [vercel.json](../vercel.json)):**
  - Leave Vercel **Root Directory** blank (repo root).
  - Framework Preset: `Vite`
  - Build Command: `npm run build --workspace=client`
  - Output Directory: `client/dist`
- **`client` Subdirectory (uses [client/vercel.json](../client/vercel.json)):**
  - Set Vercel **Root Directory** to `client`.
  - Framework Preset: `Vite`
  - Build Command: `npm run build`
  - Output Directory: `dist`

### Required Rewrite Check Before Deploying

If your Render backend URL is different from `https://codearena-roco.onrender.com`, update the `/api/:path*` rewrite `destination` in both [vercel.json](../vercel.json) and [client/vercel.json](../client/vercel.json):

```json
{
  "source": "/api/:path*",
  "destination": "https://<your-render-service>.onrender.com/api/:path*"
}
```

### Routing, Security & Caching Behavior Configured

- **SPA Fallback Rewrite (`/(.*) -> /index.html`):** Ensures direct navigation and hard browser reloads on nested client routes (`/problems`, `/problems/two-sum`, `/profile`, `/bookmarks`, `/admin`) return HTTP `200` with `index.html`.
- **Immutable Static Asset Cache:** `/assets/(.*)` uses `Cache-Control: public, max-age=31536000, immutable`.
- **HTML Revalidation:** `/index.html` uses `Cache-Control: no-cache, must-revalidate` so new deployments take effect immediately.
- **Edge Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.

---

## 6. Code Execution Setup (Judge0 CE)

CodeArena's execution engine in [judge0.service.js](../server/src/services/judge0.service.js) runs exclusively on the backend and uses `base64_encoded=true`, `enable_network: false`, bounded CPU/memory/wall-time sandbox limits, an `AbortController` HTTP timeout (`>= 10000ms`, scaled for longer problem time limits), and `sanitizeExecutionText` output scrubbing before returning diagnostics to clients.

### Option A: RapidAPI Judge0 CE

1. Subscribe to Judge0 CE on RapidAPI.
2. Configure on Render:
   ```env
   JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
   JUDGE0_API_HOST=judge0-ce.p.rapidapi.com
   JUDGE0_API_KEY=<your-rapidapi-key>
   ```

### Option B: Self-Hosted Judge0 CE

1. Host Judge0 CE on a Linux VPS/VM supporting Docker + cgroups v1/v2 (standard serverless containers without privileged container runtime cannot run Judge0's `isolate` sandbox).
2. Enable TLS (`https://...`) and authentication token protection (`AUTHN_HEADER=X-Auth-Token`, `AUTHN_TOKEN=<secret>`).
3. Configure on Render (leave `JUDGE0_API_HOST` unset):
   ```env
   JUDGE0_API_URL=https://judge.yourdomain.com
   JUDGE0_API_KEY=<your-x-auth-token>
   ```

When properly configured, `GET /api/health` returns `"codeExecutionConfigured": true` without exposing upstream URLs or keys. If unconfigured, Run/Submit endpoints fail cleanly with HTTP `503` (`JUDGE_SERVICE_NOT_CONFIGURED`).

---

## 7. Security & Operational Controls in Production

When `NODE_ENV=production`:
- **Reverse Proxy Trust:** `app.set('trust proxy', 1)` ensures `req.ip` and `req.protocol` reflect Render's TLS proxy headers (`X-Forwarded-For`, `X-Forwarded-Proto`).
- **Secure Cookies:** `codearena_token` is set with `httpOnly: true`, `secure: true`, `sameSite: 'none'`; `codearena_csrf` is set with `httpOnly: false`, `secure: true`, `sameSite: 'none'`.
- **CORS & CSRF Enforcement:** Requests with disallowed `Origin`/`Referer` headers receive HTTP `403` (`CSRF_INVALID_ORIGIN`) on state-changing routes, and disallowed CORS origins do not receive `Access-Control-Allow-Credentials: true`. Mutating requests require valid CSRF double-submit token matching (`X-CSRF-Token` matching `codearena_csrf`) or CORS-preflighted `X-Requested-With: XMLHttpRequest`.
- **Rate Limiting:** `apiRateLimiter` (300 req / 15 min), `authRateLimiter` (30 req / 15 min), `submissionRateLimiter` (20 req / 1 min).
- **Production Error Handling:** [errorHandler.js](../server/src/middleware/errorHandler.js) and [apiResponse.js](../server/src/utils/apiResponse.js) omit stack traces and replace unhandled 5xx messages with `"An unexpected server error occurred"`.

---

## 8. Post-Deployment Verification Checklist

Run these checks against your live URLs immediately after deploying both Render and Vercel:

1. **Backend Health Check:**
   ```bash
   curl -i https://<your-render-service>.onrender.com/api/health
   ```
   Verify HTTP `200`, `"status": "healthy"`, `"environment": "production"`, `"codeExecutionConfigured": true`, and `"database.status": "connected"`.
2. **Vercel Proxy & Health Check:**
   ```bash
   curl -i https://<your-app>.vercel.app/api/health
   ```
   Verify identical healthy JSON response through the Vercel rewrite.
3. **Production Error Sanitization:**
   ```bash
   curl -i https://<your-app>.vercel.app/api/does-not-exist
   ```
   Verify HTTP `404` (`ROUTE_NOT_FOUND`) with no `stack` property.
4. **SPA Routing & Hard Reload:**
   Visit `https://<your-app>.vercel.app/problems/two-sum` directly in a browser and press hard refresh (`Ctrl+Shift+R` / `Cmd+Shift+R`). Confirm the page renders cleanly without a Vercel `404`.
5. **Authentication & Cookie Persistence:**
   Register or log in, confirm `Set-Cookie` on `POST /api/auth/login` contains `HttpOnly`, `Secure`, and `SameSite=None`, reload `/dashboard`, and confirm the authenticated session persists, then test **Log out**.
6. **Code Execution & Submission Workflow:**
   Open a problem (e.g., **Two Sum**), click **Run Code** with both sample cases and **Custom Input**, then click **Submit** with a valid solution and confirm verdict `Accepted` updates dashboard progress.
7. **Unauthorized Origin Protection (CORS/CSRF):**
   Confirm mutating requests (`POST /api/auth/login`) from an untrusted `Origin: https://evil.example.com` are rejected with HTTP `403`.

### Common Troubleshooting

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| `403 CSRF_INVALID_ORIGIN` on login/submit | `CLIENT_ORIGIN` on Render does not match exact browser origin (or has trailing slash / missing `www` / preview domain) | Set `CLIENT_ORIGIN` to comma-separated exact origins without trailing slashes and redeploy Render. |
| Cookies missing / user logged out on reload | Calling cross-origin `onrender.com` API in strict browser cookie mode or Render proxy mismatch | Use Vercel same-origin `/api` proxy (leave `VITE_API_BASE_URL` unset or `/api`). Verify `destination` URL matches Render service URL. |
| `503 JUDGE_SERVICE_NOT_CONFIGURED` on Run/Submit | Missing `JUDGE0_API_URL` or missing `JUDGE0_API_KEY` for RapidAPI | Set `JUDGE0_API_URL`, `JUDGE0_API_KEY`, and `JUDGE0_API_HOST` (if RapidAPI) on Render and restart service. |
| Server exits immediately on Render boot | Missing `MONGODB_URI`, missing `JWT_SECRET`/`COOKIE_SECRET`, or secret `< 32` chars | Verify Render env vars match Section 2 constraints. |
| `404` on page refresh for `/problems/...` | Missing SPA catch-all rewrite | Verify `vercel.json` / `client/vercel.json` `/(.*) -> /index.html` rule is deployed after `/api/:path*`. |

---

## 9. Local Verification Summary (Pre-Cloud Readiness)

Before handing off to live cloud provisioning, the following checks were executed and verified in this workspace:

- **Deployment & Security Regression Tests:** Verified production secret enforcement (`JWT_SECRET`, `COOKIE_SECRET`, `MONGODB_URI`), multi-origin `CLIENT_ORIGIN` CORS & CSRF filtering, reverse-proxy `Secure; SameSite=None` cookies behind `X-Forwarded-Proto: https`, synchronized `vercel.json` / `client/vercel.json` configs, and absence of secrets in built `client/dist/assets/*.js` ([deployment.test.js](../server/tests/deployment.test.js)).
- **Local Production-Mode Server & Proxy Preview:** Verified `NODE_ENV=production` boot against MongoDB, `/api/health` (`codeExecutionConfigured: true`), error stack redaction on `404`, auth cookie issuance, `base64_encoded=true` Judge0 round-trip, and `vite preview` SPA deep-link reload (`/problems/two-sum`).
- **Lint, Build & Automated Test Suites:** Verified ESLint/oxlint (`lint`), Vite production build (`build`), backend Vitest suite (`test:server`), frontend Vitest suite (`test:client`), and Playwright E2E suite (`test:e2e`).
- **Pending Live Cloud Verification:** Live URLs on Vercel, Render, MongoDB Atlas, and production Judge0 CE were **not** created or tested from this local environment because external cloud credentials and CLI sessions (`vercel`, `render`) are not connected here. Complete Sections 3–8 on your cloud accounts before marking live deployment finished.
