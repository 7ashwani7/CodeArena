import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { Problem } from '../src/models/Problem.js';
import { seedProblems } from '../src/scripts/seed.js';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME } from '../src/utils/token.js';

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await seedProblems();
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe('Phase 16 Complete End-to-End Backend Journey (Real Express + MongoDB)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('executes full user lifecycle: register -> login -> browse -> run custom input -> submit Accepted -> progress -> bookmark -> logout -> unauthorized', async () => {
    const newUser = {
      name: 'Journey Coder',
      username: 'journey_coder',
      email: 'journey@codearena.dev',
      password: 'JourneyPassword123!'
    };

    // 1. Register a new user
    const regRes = await request(app)
      .post('/api/auth/register')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send(newUser)
      .expect(201);

    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.user.username).toBe('journey_coder');
    const regCookies = regRes.headers['set-cookie'];

    // Logout from registration session, then perform explicit Step 2 Login
    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', regCookies)
      .set('X-Requested-With', 'XMLHttpRequest')
      .expect(200);

    // 2. Log in with newly registered user
    const loginRes = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: newUser.email, password: newUser.password })
      .expect(200);

    const sessionCookies = loginRes.headers['set-cookie'];
    const csrfCookie = sessionCookies.find((c) => c.startsWith(`${CSRF_COOKIE_NAME}=`));
    const csrfToken = csrfCookie.split(';')[0].split('=')[1];
    const authCookie = sessionCookies.find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`));

    // 3. Open coding problem from catalog
    const catalogRes = await request(app)
      .get('/api/problems?search=Two%20Sum')
      .set('Cookie', [authCookie])
      .expect(200);

    expect(catalogRes.body.data.length).toBeGreaterThanOrEqual(1);
    const problemRes = await request(app)
      .get('/api/problems/two-sum')
      .set('Cookie', [authCookie])
      .expect(200);

    const twoSum = problemRes.body.data;
    expect(twoSum.slug).toBe('two-sum');
    expect(twoSum).not.toHaveProperty('judgeTestCases');

    const solutionCode =
      'function twoSum(nums, target) { return [0, 1]; }';

    // 4 & 5. Write code and run custom input via Judge0 transport mock
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          status: { id: 3, description: 'Accepted' },
          stdout: '[0,1]',
          stderr: '',
          time: '0.025',
          memory: 24576
        })
    });

    const runRes = await request(app)
      .post('/api/submissions/run')
      .set('Cookie', [authCookie, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set('X-CSRF-Token', csrfToken)
      .send({
        problemId: twoSum._id,
        language: 'javascript',
        sourceCode: solutionCode,
        customInput: '[2,7]\n9'
      })
      .expect(200);

    expect(runRes.body.data.isCustomRun).toBe(true);
    expect(runRes.body.data.stdout).toBe('[0,1]');
    expect(runRes.body.data.status).toBe('Accepted');

    // 6 & 7. Submit code and receive Accepted verdict across all judge test cases
    const expectedOutputs = ['[0,1]', '[1,2]', '[2,4]', '[0,1]'];
    let tcIdx = 0;
    globalThis.fetch = vi.fn().mockImplementation(async () => ({
      ok: true,
      json: () =>
        Promise.resolve({
          status: { id: 3, description: 'Accepted' },
          stdout: expectedOutputs[tcIdx++] || '[0,1]',
          stderr: '',
          time: '0.032',
          memory: 32768
        })
    }));

    const submitRes = await request(app)
      .post('/api/submissions')
      .set('Cookie', [authCookie, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set('X-CSRF-Token', csrfToken)
      .send({
        problemId: twoSum._id,
        language: 'javascript',
        sourceCode: solutionCode
      })
      .expect(201);

    expect(submitRes.body.data.verdict).toBe('Accepted');
    expect(submitRes.body.data.passedTestCases).toBe(4);
    expect(submitRes.body.data.totalTestCases).toBe(4);

    // 8. Verify user progress & problem status update
    const progressRes = await request(app)
      .get('/api/users/me/progress')
      .set('Cookie', [authCookie])
      .expect(200);

    expect(progressRes.body.data.overview.totalSolved).toBe(1);
    expect(progressRes.body.data.overview.submissions.accepted).toBe(1);
    expect(progressRes.body.data.recentAcceptedSubmissions).toHaveLength(1);

    // 9. Bookmark the problem and verify in saved bookmarks list
    await request(app)
      .post(`/api/users/me/bookmarks/${twoSum._id}`)
      .set('Cookie', [authCookie, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set('X-CSRF-Token', csrfToken)
      .send({})
      .expect(200);

    const bookmarksRes = await request(app)
      .get('/api/users/me/bookmarks')
      .set('Cookie', [authCookie])
      .expect(200);

    expect(bookmarksRes.body.data.length).toBe(1);
    expect(bookmarksRes.body.data[0].problem.slug).toBe('two-sum');
    expect(bookmarksRes.body.data[0].problem.status).toBe('Solved');

    // Also test unauthorized access before logout (regular user hitting admin endpoints -> 403)
    await request(app)
      .get('/api/admin/overview')
      .set('Cookie', [authCookie])
      .expect(403);

    // 10. Log out and confirm session is revoked (subsequent request -> 401 SESSION_REVOKED)
    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [authCookie, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    const revokedRes = await request(app)
      .get('/api/users/me/progress')
      .set('Cookie', [authCookie])
      .expect(401);
    expect(revokedRes.body.error.code).toBe('SESSION_REVOKED');
  });

  it('evaluates Compilation Error, Wrong Answer, Runtime Error, and unauthenticated rejections accurately', async () => {
    const errUser = await request(app)
      .post('/api/auth/register')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        name: 'Verdict Checker',
        username: 'verdict_checker',
        email: 'verdicts@codearena.dev',
        password: 'VerdictPassword123!'
      })
      .expect(201);

    const cookie = errUser.headers['set-cookie'].find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`));
    const prob = await Problem.findOne({ slug: 'valid-parentheses' });

    // Unauthenticated requests blocked with 401
    await request(app)
      .post('/api/submissions')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ problemId: prob._id, language: 'cpp', sourceCode: 'broken' })
      .expect(401);

    // Compilation Error
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          status: { id: 6, description: 'Compilation Error' },
          compile_output: 'Solution.cpp:4:12: error: expected ";" before "}"'
        })
    });
    const compileErr = await request(app)
      .post('/api/submissions')
      .set('Cookie', [cookie])
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ problemId: prob._id, language: 'cpp', sourceCode: 'class Solution {}' })
      .expect(201);
    expect(compileErr.body.data.verdict).toBe('Compilation Error');
    expect(compileErr.body.data.safeErrorDetails).toContain('expected ";"');

    // Wrong Answer on 1st test case
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          status: { id: 4, description: 'Wrong Answer' },
          stdout: 'false'
        })
    });
    const wrongAns = await request(app)
      .post('/api/submissions')
      .set('Cookie', [cookie])
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ problemId: prob._id, language: 'javascript', sourceCode: 'function isValid() { return false; }' })
      .expect(201);
    expect(wrongAns.body.data.verdict).toBe('Wrong Answer');
    expect(wrongAns.body.data.passedTestCases).toBe(0);

    // Runtime Error on 1st test case
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          status: { id: 11, description: 'Runtime Error (NZEC)' },
          stderr: 'TypeError: Cannot read properties of null'
        })
    });
    const runtimeErr = await request(app)
      .post('/api/submissions')
      .set('Cookie', [cookie])
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ problemId: prob._id, language: 'javascript', sourceCode: 'function isValid() { null.x(); }' })
      .expect(201);
    expect(runtimeErr.body.data.verdict).toBe('Runtime Error');
    expect(runtimeErr.body.data.safeErrorDetails).toContain('TypeError');
  });
});
