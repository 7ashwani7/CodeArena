# CodeArena — Complete Technology Stack Specification

> **Phase 01 Deliverable**  
> **Status:** Active & Verified Tech Stack  
> **Repository:** [CodeArena (GitHub: 7ashwani7/CodeArena)](https://github.com/7ashwani7/CodeArena)

---

## 1. Technology Matrix Overview

| Layer | Primary Technology | Version | Purpose & Responsibilities |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | `^19.2.8` | Component-based UI layer, hooks, and virtual DOM rendering |
| **Build Tool & Bundler**| Vite | `^8.3.0` | Next-generation ESM dev server, lightning-fast HMR, Rollup production bundler |
| **Frontend Routing** | React Router | `^7.3.0` | Client-side routing, protected routes, URL query parameter management |
| **Code Editor Engine** | Monaco Editor | `^4.7.0` | In-browser VS Code kernel, syntax highlighting, bracket matching, multi-language support |
| **Data Visualization** | Recharts | `^3.10.1` | Declarative charting for user progress, activity metrics, and acceptance statistics |
| **Iconography** | Lucide React | `^1.16.0` | Accessible, modern, lightweight SVG icons |
| **Backend Runtime** | Node.js | `>=22.0.0` | Asynchronous event-driven JavaScript server runtime |
| **Web Framework** | Express.js | `^4.21.2` | Robust REST API server, route middleware, request handling |
| **Database ODM** | Mongoose | `^8.13.0` | Schema validation, type casting, relationships, and MongoDB query abstractions |
| **Database Engine** | MongoDB Atlas | `>=7.0` / M0+ | Scalable cloud document database for problems, users, submissions, and logs |
| **Authentication** | jsonwebtoken | `^9.0.3` | Cryptographic JWT signing and verification for stateless sessions |
| **Password Hashing** | bcryptjs | `^3.0.3` | One-way salted password hashing (10 salt rounds) |
| **Security Headers** | Helmet | `^8.0.0` | Secure HTTP headers (CSP, HSTS, X-Content-Type-Options, etc.) |
| **CORS Middleware** | cors | `^2.8.5` | Strict origin whitelisting with credential support |
| **Rate Limiting** | express-rate-limit | `^8.7.1` | DoS and brute-force prevention on auth and submission endpoints |
| **Code Sandbox** | Judge0 CE | `>=1.13.0` | Isolated containerized code compilation and execution sandbox |
| **Test Runner** | Vitest | `^3.0.7` | Modern, Vite-native unit and integration test runner |
| **HTTP Assertions** | Supertest | `^7.0.0` | Fluent HTTP integration testing for Express endpoints |
| **DOM Environment** | jsdom | `^26.0.0` | Headless browser DOM simulation for client React component tests |
| **In-Memory Database**| mongodb-memory-server | `^11.3.0` | Isolated, zero-dependency in-memory MongoDB server for testing |
| **E2E Automation** | Playwright | `^1.64.1` | Cross-browser automated end-to-end integration testing |
| **Linter & Quality** | Oxlint | `^1.81.0` | High-speed Rust-based JavaScript/JSX linter |

---

## 2. Architectural Rationale & Justifications

### 2.1 Pure JavaScript & JSX (No TypeScript / TSX)
- **Design Rule**: CodeArena strictly utilizes modern ECMAScript standard syntax (`.js` and `.jsx`).
- **Why Avoid TypeScript for this Platform**:
  1. **Zero Transpilation Bottlenecks**: Instant startup, rapid Hot Module Replacement (HMR) under Vite, and zero build compilation delays.
  2. **Standard Native Runtime**: Node.js natively runs modern ES modules without complex tsconfig mappings, loaders (`ts-node`, `tsx`), or sourcemap desynchronization.
  3. **Runtime Schema Verification**: Application security relies on **runtime validation** (`express-validator` and Mongoose schemas), which enforces data boundaries where compile-time TypeScript types are completely erased at runtime.
  4. **Lightweight Tooling**: Native code quality is guaranteed through `oxlint` (Rust-based linter) and comprehensive Vitest test coverage rather than heavy TypeScript typecheck steps.

### 2.2 Monaco Editor vs Alternative Editors
- Monaco Editor (`@monaco-editor/react`) provides the exact editor core powering Visual Studio Code.
- It provides users with familiar developer keybindings, bracket matching, indentation guides, multi-cursor support, and syntax highlighting across JavaScript, Python, Java, and C++.
- Lighter alternatives (e.g. CodeMirror or Ace) lack out-of-the-box feature parity with professional coding interview platforms.

### 2.3 Judge0 CE vs In-Process Sandboxing
- **Safety Boundary**: CodeArena NEVER executes user code in the Node.js process. In-process sandboxes (e.g. `eval`, `vm`, `vm2`) suffer from known sandbox-escape vulnerabilities, memory exhaustion, and CPU starvation attacks.
- **Hardened Isolation**: Judge0 CE compiles and runs untrusted source code inside ephemeral Docker containers backed by Linux kernel `cgroups`, `seccomp`, and network isolation boundaries.
- **Resource Constraints**: Strictly enforces 2.0s CPU time limit, 128 MB RAM ceiling, and 5.0s wall-clock time limit per test case.

### 2.4 HTTP-Only Cookie Authentication with Dual-Transport Fallback
- Storing JWT access tokens exclusively in `httpOnly`, `Secure`, `SameSite=Lax` cookies prevents Cross-Site Scripting (XSS) attacks from exfiltrating authentication credentials.
- To maintain flexible deployment topologies (such as when the frontend is hosted on Vercel and the backend is on Render with distinct subdomains), CodeArena implements a dual-transport system that seamlessly accepts `Authorization: Bearer <token>` while preserving double-submit CSRF protections.
