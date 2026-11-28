# CodeArena — Full-Stack Rebuild Implementation Roadmap

> **Phase 01 Deliverable**  
> **Status:** Active Roadmap & Planning Baseline  
> **Repository:** [CodeArena (GitHub: 7ashwani7/CodeArena)](https://github.com/7ashwani7/CodeArena)

---

## 1. Roadmap Overview & Phased Strategy

CodeArena's rebuild is organized into sequential, modular phases. Each phase establishes strict verification criteria and delivers demonstrable capabilities before progressing to the next.

```mermaid
flowchart LR
    P1["Phase 01: Analysis & Setup (Complete)"] --> P2["Phase 02: Core Backend Engine"]
    P2 --> P3["Phase 03: Workspace & Monaco Polish"]
    P3 --> P4["Phase 04: Dashboard & Analytics"]
    P4 --> P5["Phase 05: Admin Portal & Problem CMS"]
    P5 --> P6["Phase 06: Quality, E2E & Perf Testing"]
    P6 --> P7["Phase 07: Production Deployment"]
```

---

## 2. Phase-by-Phase Roadmap

### Phase 01: Repository Analysis, Technical Audit, and Setup (Current Phase)
- [x] Comprehensive code audit of frontend, backend, database models, and deployment specs.
- [x] Resolve environment and runtime blocking issues (binaries, Node 22 localStorage, shebang evaluation, test runner cache).
- [x] Standardize folder structure across client and server workspaces (`layouts/`, `contexts/`, `utils/`, `styles/`).
- [x] Baseline test verification: 177 unit & integration tests passing, 0 linter errors across 105 files.
- [x] Author technical deliverables: `PROJECT_AUDIT.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `TECH_STACK.md`.

---

### Phase 02: Core Backend Engine & Sandbox Robustness
- **Objectives:** Enhance Judge0 resilience, add custom test case execution, and expand problem bank seeds.
- **Key Deliverables:**
  - **Ad-Hoc Custom Test Case Execution**: Extend `POST /api/submissions/run` to support custom arbitrary user-supplied `stdin` values without modifying existing problem examples.
  - **Judge0 Fallback & Health Failover**: Implement retry logic and fallback mechanisms when Judge0 experiences transient rate limits or timeout errors.
  - **Comprehensive Problem Seeding**: Expand problem bank from 18 to 35+ well-crafted LeetCode-style problems across Arrays, Strings, Trees, Graphs, Dynamic Programming, and Backtracking.
  - **Submission Queue Optimization**: Introduce submission concurrency throttling to prevent rapid burst starvation of external execution workers.

---

### Phase 03: Frontend Re-architecture & Monaco Editor Polish
- **Objectives:** Build an authentic, distraction-free LeetCode-style coding experience.
- **Key Deliverables:**
  - **Resizable Split-Pane Layout**: Implement draggable divider between the problem description specification and the Monaco code editor.
  - **Interactive Console Drawer**:
    - **Tab 1: Test Cases**: View and edit sample test case arguments. Add custom test cases with instant JSON validation.
    - **Tab 2: Run Code Output**: Display stdout, execution time, memory usage, and visual diff between actual and expected output.
    - **Tab 3: Final Verdict**: Render celebration banner for `Accepted`, or structured error callouts for `Wrong Answer`, `Runtime Error`, `Compilation Error`, or `Time Limit Exceeded`.
  - **Language Selection & Reset**: Persist draft solutions in localStorage per problem and language. Add "Reset to Starter Template" modal confirmation.
  - **Keyboard Shortcuts**: Global `Ctrl + Enter` (Run) and `Ctrl + Shift + Enter` (Submit) shortcuts with accessible visual indicators.

---

### Phase 04: User Dashboard & Analytics Expansion
- **Objectives:** Deliver rich visual feedback on student learning and interview readiness.
- **Key Deliverables:**
  - **Submission Activity Heatmap**: GitHub-style interactive calendar matrix rendering submission volume across the past 365 days.
  - **Topic Proficiency Mastery**: Radial / donut breakdown of solved problems across Data Structures & Algorithms categories.
  - **Chronological Submission History**: Paginated, filterable table of past attempts with status badges, execution metrics, and a "View Code" modal.
  - **Personal Bookmarking**: Dedicated bookmarked problems list with one-click navigation to the coding workspace.

---

### Phase 05: Administrative Content Portal & Problem Lifecycle
- **Objectives:** Provide a complete CMS for problem creation, editing, and testcase curation.
- **Key Deliverables:**
  - **Markdown Problem Editor**: Split-screen markdown editor with live preview for mathematical LaTeX expressions and algorithmic diagrams.
  - **Test Case Management**: Dedicated UI for defining public example test cases and uploading private/hidden judge test cases with strict validation.
  - **Problem Publication State**: Toggle problems between `Draft`, `Published`, and `Archived` with dependency checks preventing deletion of attempted problems.
  - **Audit Log Inspector**: Paginated timeline of administrative actions with IP, username, and timestamp filtering.

---

### Phase 06: Quality Assurance, Performance & E2E Testing
- **Objectives:** Enforce rigorous test coverage and automated browser verification.
- **Key Deliverables:**
  - **Full Regression Testing**: Ensure all unit, integration, and API edge cases remain 100% passing.
  - **Playwright E2E Test Suite**: End-to-end automated flows covering:
    - User registration, login, profile updates, and session revocation.
    - Problem search, filtering, and detail navigation.
    - Code editing, custom test running, and official submission judging.
    - Admin problem authoring, publishing, and audit inspection.
  - **Load & Concurrency Testing**: Verify server stability under simulated multi-user submission load.
  - **CI/CD Automation**: GitHub Actions workflow running Oxlint, Vitest, and Playwright on all pull requests.

---

### Phase 07: Production Deployment & Observability
- **Objectives:** Ship CodeArena to production cloud infrastructure.
- **Key Deliverables:**
  - **Vercel Frontend Deployment**: Optimized production build with SPA routing rewrites and asset compression.
  - **Render Backend Deployment**: Web service configuration with HTTPS, environment secrets, and graceful shutdown handling.
  - **MongoDB Atlas Production Cluster**: Multi-region replica set with automated backups, secure network allowlists, and optimized indexes.
  - **Health Monitoring & Alerts**: Centralized structured logging, `/api/health` diagnostic monitors, and automated uptime pings.
