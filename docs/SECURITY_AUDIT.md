# CodeArena Security Audit (Phase 15 & Phase 18 Verification)

**Audit Scope:** Authentication, authorization, CSRF protection, XSS protection, NoSQL injection, ReDoS prevention, rate limiting, input validation, secure cookies, password hashing, CORS, security headers, secret management, error disclosure, hidden test-case isolation, and Judge0 CE execution security.

---

## 1. Executive Summary

All security controls have been audited against the live codebase across Phases 15, 17, and 18:

### Implemented Strong Controls
- **Password Hashing:** `bcryptjs` with `SALT_ROUNDS = 12` ([User.js](../server/src/models/User.js)); `auth.service.js` executes dummy hash comparisons on missing emails to mitigate user-enumeration timing attacks.
- **Session Revocation:** JWT (`HS256`) claims reference a SHA-256 `sessionHash` stored in `RefreshToken` (`expiresAt` TTL index). `requireAuth` checks both cryptographic JWT validity and `isRevoked === false`. Raw session tokens are never stored in MongoDB or `localStorage`/`sessionStorage`.
- **RBAC & Resource Ownership:** All admin routes enforce `requireAuth` + `requireRole('admin')` against database-stored `user.role`. Submissions restrict `GET /api/submissions/:id` to owner or admin; bookmarks filter strictly by `req.user._id`.
- **Hidden Test-Case Protection:** `Problem.judgeTestCases` is marked `select: false`, stripped in `toJSON`, omitted from public catalog/detail/related queries, and suppressed from error diagnostics when `isHidden: true`. Draft and archived problems are blocked from public reads and user submissions.
- **Sandboxed Execution:** Code executes exclusively in Judge0 CE with `enable_network: false`, bounded CPU/memory/wall limits, `base64_encoded=true` in production, and output/path/env scrubbing via `sanitizeExecutionText`.

### Vulnerabilities Remediated in Audits (Phase 15 – Phase 18)

| Severity | Finding | Remediation | Location |
| :--- | :--- | :--- | :--- |
| **High** | Client-side JWT storage (`codearena_jwt`) & raw `token` JSON emission | Removed browser storage JWTs & auth JSON `token`; rely strictly on `HttpOnly` `codearena_token` cookies | [auth.controller.js](../server/src/controllers/auth.controller.js), [api.js](../client/src/services/api.js) |
| **Medium** | Nested regex quantifier `(?:\/[^\s:'"]*)*` causing ReDoS on crafted `stderr`/`compileOutput` diagnostics | Replaced `[^\s:'"]*` with negated slash class `[^\s:'"/]+` for guaranteed linear O(n) execution | [judge0.service.js](../server/src/services/judge0.service.js) |
| **Medium** | Forged `X-CSRF-Token` bypassed when `X-Requested-With` was present | Evaluate `X-CSRF-Token` first with `crypto.timingSafeEqual` so forged tokens are rejected immediately (`403 CSRF_TOKEN_MISMATCH`) | [csrf.js](../server/src/middleware/csrf.js) |
| **Medium** | Missing global NoSQL `$`-operator, dot-key, null-byte & prototype pollution filter | Added `sanitizeRequestInputs` middleware across `req.body`, `req.query`, `req.params` | [sanitize.js](../server/src/middleware/sanitize.js) |
| **Medium** | Unprotected API reads against scraping & missing `trust proxy` | Added `apiRateLimiter` (300/15m on `/api`) and `app.set('trust proxy', 1)` in production | [rateLimiter.js](../server/src/middleware/rateLimiter.js), [app.js](../server/src/app.js) |
| **Medium** | Protocol-relative (`//` / `/\`) and unsafe avatar URIs | Rejected `//` and `/\` server & client-side; `isSafeAvatarUrl` + `referrerPolicy="no-referrer"` | [user.validator.js](../server/src/validators/user.validator.js), [auth.validator.js](../server/src/validators/auth.validator.js), [UserAvatar.jsx](../client/src/components/common/Avatar/UserAvatar.jsx) |
| **Medium** | Weak default secrets allowed at production boot & single-origin `CORS` | Production boot throws if `JWT_SECRET`/`COOKIE_SECRET` `< 32` chars or default; comma-separated `ALLOWED_ORIGINS` | [env.js](../server/src/config/env.js), [app.js](../server/src/app.js) |
| **Low/Med** | Array query params (`?language=a&language=b`) or missing body caused unhandled `500` TypeErrors | Added `typeof === 'string'` guards on query filters and safe `req.body \|\| {}` destructuring | [submission.validator.js](../server/src/validators/submission.validator.js), [problem.validator.js](../server/src/validators/problem.validator.js), [user.validator.js](../server/src/validators/user.validator.js) |
| **Low** | Production `CastError` / `11000` errors echoed raw `value`/`keyValue`; logger lacked infra key names; email lacked max length | Omit `value`/`duplicate` in `NODE_ENV=production`; added `judge0_api_key`/`x-rapidapi-key`/`x-auth-token`/`mongodb_uri` redaction; capped email at `254` chars | [errorHandler.js](../server/src/middleware/errorHandler.js), [logger.js](../server/src/utils/logger.js), [User.js](../server/src/models/User.js) |

---

## 2. Detailed Security Domain Matrix

| Domain | Status | Audited Implementation |
| :--- | :--- | :--- |
| **Authentication** | **Verified** | `requireAuth` validates JWT signature/expiry + non-revoked `RefreshToken` (`sessionHash`) + DB user load without `passwordHash`. |
| **Authorization** | **Verified** | `requireRole('admin')` verifies DB `user.role`; registration forces `role: 'user'`; self/last-admin demotion blocked. |
| **CSRF Protection** | **Verified*** | Double-submit cookie (`codearena_csrf`) compared via `crypto.timingSafeEqual`, production `Origin`/`Referer` allowlisting against `env.ALLOWED_ORIGINS`, plus CORS-preflighted `X-Requested-With: XMLHttpRequest` fallback when no CSRF token is sent. \*Architectural trade-off noted below. |
| **XSS Protection** | **Verified** | React automatic escaping (no `dangerouslySetInnerHTML`, `innerHTML`, or `eval`), `<`/`>` stripping on user `name`, safe URL schemes on avatars, Helmet headers. |
| **NoSQL & ReDoS** | **Verified** | Global `sanitizeRequestInputs`, `escapeRegex()` on all search filters, `ObjectId.isValid()` checks, and ReDoS-safe sanitizer regex verified at `< 100ms` for 5,000+ slashes. |
| **Rate Limiting** | **Verified** | `authRateLimiter` (30/15m), `submissionRateLimiter` (20/1m), `apiRateLimiter` (300/15m), enabled outside `NODE_ENV=test` with `trust proxy = 1` in production. |
| **Input Validation** | **Verified** | Whitelisted payload validators (`100kb` Express body cap, `64KB` source code, `16KB` custom input, bounded test-case counts/lengths, type guards against HTTP Parameter Pollution). |
| **Secure Cookies** | **Verified** | `codearena_token` sets `httpOnly: true`, `secure: true`, `sameSite: 'none'` in production (`lax` in dev); matching clear options on logout. |
| **CORS & Headers** | **Verified** | Dynamic `cors` origin check against `env.ALLOWED_ORIGINS` (`credentials: true`); Helmet (`frameguard: deny`, `CORP: same-origin`, `referrerPolicy: strict-origin-when-cross-origin`); `x-powered-by` disabled. |
| **Secrets & Logs** | **Verified** | Production secrets enforced at boot; `logger.js` redacts passwords, bearer tokens, JWT/cookie secrets, Judge0 keys, and `mongodb_uri`; no server secrets bundled in `client/dist`. |

---

## 3. Known Security Design Notes & Future Hardening

1. **CSRF `X-Requested-With` Fallback Trade-Off:** Because [api.js](../client/src/services/api.js) sends `X-Requested-With: XMLHttpRequest` on requests (helpful when direct cross-origin Vercel -> Render requests cannot read Render's `codearena_csrf` via `document.cookie`), [csrf.js](../server/src/middleware/csrf.js) accepts `X-Requested-With: XMLHttpRequest` if no explicit `X-CSRF-Token` header/field is present (relying on strict CORS allowlisting + production `Origin`/`Referer` validation). Deploying behind the recommended same-origin Vercel `/api/:path*` proxy makes `codearena_csrf` readable by `document.cookie`, allowing future strict double-submit-only enforcement if desired.
2. **Legacy JWT Claims Without `sessionHash`:** `requireAuth` checks `RefreshToken` when `decoded.sessionHash` is present (and all current logins/registrations embed `sessionHash`); requiring `decoded.sessionHash` unconditionally once legacy tokens expire is recommended.
3. **Production Secret Scanning:** Verified via `deployment.test.js` that compiled frontend bundle assets (`client/dist/assets/*.js`) never reference `JUDGE0_API_KEY`, `JWT_SECRET`, `COOKIE_SECRET`, or `MONGODB_URI`.
