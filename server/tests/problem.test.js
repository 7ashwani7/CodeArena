import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { Problem } from '../src/models/Problem.js';
import { ProblemProgress } from '../src/models/ProblemProgress.js';
import { Submission } from '../src/models/Submission.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Bookmark } from '../src/models/Bookmark.js';
import { seedProblems } from '../src/scripts/seed.js';
import { createOrPromoteAdmin } from '../src/scripts/createAdmin.js';
import { signJwtToken, AUTH_COOKIE_NAME } from '../src/utils/token.js';


let mongod;

beforeAll(async () => {
  // Spin up an in-memory real MongoDB server for isolated integration testing
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);

  // Seed with standard test problem bank
  await seedProblems();
}, 60000); // 60s timeout for first-time binary startup

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe('Problems API Foundation', () => {
  describe('GET /api/problems — Listing & Pagination', () => {
    it('returns 200 with standard envelope and pagination metadata', async () => {
      const res = await request(app)
        .get('/api/problems')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(res.body).toHaveProperty('success', true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body).toHaveProperty('meta');
      expect(res.body.meta).toHaveProperty('page', 1);
      expect(res.body.meta).toHaveProperty('limit', 10);
      expect(res.body.meta).toHaveProperty('totalItems', 17);
      expect(res.body.meta).toHaveProperty('totalPages', 2);
      expect(res.body.meta).toHaveProperty('hasNextPage', true);
      expect(res.body.meta).toHaveProperty('hasPrevPage', false);
    });

    it('respects page and limit parameters correctly', async () => {
      const res = await request(app)
        .get('/api/problems?page=2&limit=5')
        .expect(200);

      expect(res.body.meta.page).toBe(2);
      expect(res.body.meta.limit).toBe(5);
      expect(res.body.data.length).toBe(5);
    });

    it('clamps limit to maximum 50 when client requests excessive size', async () => {
      const res = await request(app)
        .get('/api/problems?limit=500')
        .expect(400); // Exceeds validator limit (1-50)

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid non-integer or negative page numbers', async () => {
      const res = await request(app)
        .get('/api/problems?page=-2')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Security & Projection Rules', () => {
    it('never exposes private judge test cases in list responses', async () => {
      const res = await request(app).get('/api/problems').expect(200);

      for (const problem of res.body.data) {
        expect(problem).not.toHaveProperty('judgeTestCases');
      }
    });

    it('never exposes private judge test cases in single problem response', async () => {
      const res = await request(app).get('/api/problems/two-sum').expect(200);

      expect(res.body.data).toHaveProperty('slug', 'two-sum');
      expect(res.body.data).not.toHaveProperty('judgeTestCases');
    });

    it('never returns unpublished draft problems to the public catalog', async () => {
      // Alien Dictionary Draft was seeded with publicationStatus: 'draft'
      const listRes = await request(app).get('/api/problems').expect(200);
      const slugs = listRes.body.data.map(p => p.slug);
      expect(slugs).not.toContain('alien-dictionary-draft');

      // Direct slug query to draft problem returns 404
      const singleRes = await request(app).get('/api/problems/alien-dictionary-draft').expect(404);
      expect(singleRes.body.success).toBe(false);
      expect(singleRes.body.error.code).toBe('PROBLEM_NOT_FOUND');
    });
  });

  describe('Filtering & Searching', () => {
    it('filters problems by difficulty', async () => {
      const res = await request(app).get('/api/problems?difficulty=Easy').expect(200);

      expect(res.body.data.length).toBeGreaterThan(0);
      for (const p of res.body.data) {
        expect(p.difficulty).toBe('Easy');
      }
    });

    it('rejects invalid difficulty values with 400 Bad Request', async () => {
      const res = await request(app).get('/api/problems?difficulty=SuperHard').expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('filters problems by topic', async () => {
      const res = await request(app).get('/api/problems?topic=Dynamic%20Programming').expect(200);

      expect(res.body.data.length).toBeGreaterThan(0);
      for (const p of res.body.data) {
        expect(p.topics).toContain('Dynamic Programming');
      }
    });

    it('searches problems by title keyword', async () => {
      const res = await request(app).get('/api/problems?search=reverse').expect(200);

      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].slug).toBe('reverse-linked-list');
    });
  });

  describe('GET /api/problems/:slug — Single Problem Retrieval', () => {
    it('returns 200 with full problem details for a valid slug', async () => {
      const res = await request(app).get('/api/problems/two-sum').expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('title', 'Two Sum');
      expect(res.body.data).toHaveProperty('description');
      expect(res.body.data).toHaveProperty('examples');
      expect(res.body.data).toHaveProperty('constraints');
      expect(res.body.data).toHaveProperty('starterCode');
      expect(res.body.data.starterCode).toHaveProperty('javascript');
      expect(res.body.data.starterCode).toHaveProperty('python');
    });

    it('returns 404 for non-existent slug', async () => {
      const res = await request(app).get('/api/problems/non-existent-problem').expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('PROBLEM_NOT_FOUND');
    });

    it('returns 400 for malformed slug with invalid characters', async () => {
      const res = await request(app).get('/api/problems/INVALID_SLUG!@#').expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('User Solved Status Annotation', () => {
    it('marks problems as Solved for authenticated users with recorded progress', async () => {
      // Create user and progress record for Two Sum
      const user = await User.create({
        username: 'coder_test',
        email: 'coder_test@example.com',
        passwordHash: 'dummy_hash',
        role: 'user'
      });

      const twoSum = await Problem.findOne({ slug: 'two-sum' });
      await ProblemProgress.create({
        userId: user._id,
        problemId: twoSum._id,
        status: 'Solved',
        solvedAt: new Date()
      });

      const token = signJwtToken({ sub: user._id.toString(), role: 'user' });

      const res = await request(app)
        .get('/api/problems?limit=20')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${token}`])
        .expect(200);

      const twoSumItem = res.body.data.find((p) => p.slug === 'two-sum');

      expect(twoSumItem).toBeDefined();
      expect(twoSumItem.status).toBe('Solved');

      const otherItem = res.body.data.find((p) => p.slug !== 'two-sum');
      expect(otherItem.status).toBe('Unsolved');
    });

    it('defaults status to Unsolved for unauthenticated visitors', async () => {
      const res = await request(app).get('/api/problems').expect(200);
      expect(res.body.data.every((p) => p.status === 'Unsolved')).toBe(true);
    });
  });

  describe('Admin Problem Management', () => {
    let adminToken;
    let userToken;

    beforeAll(async () => {
      const admin = await User.create({
        username: 'prob_admin',
        email: 'prob_admin@example.com',
        passwordHash: 'hash',
        role: 'admin'
      });
      adminToken = signJwtToken({ sub: admin._id.toString(), role: 'admin' });

      const regular = await User.create({
        username: 'regular_dev',
        email: 'regular_dev@example.com',
        passwordHash: 'hash',
        role: 'user'
      });
      userToken = signJwtToken({ sub: regular._id.toString(), role: 'user' });
    });

    it('forbids non-admin users from creating problems (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${userToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          title: 'Unauthorized Problem',
          slug: 'unauthorized-prob',
          difficulty: 'Easy',
          description: 'Test description'
        })
        .expect(403);

      expect(res.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');
    });

    it('allows admin to create a new problem', async () => {
      const newProblem = {
        title: 'Merge Two Sorted Lists',
        slug: 'merge-two-sorted-lists',
        difficulty: 'Easy',
        topics: ['Linked Lists'],
        description: 'Merge two sorted linked lists and return it as a new sorted list.',
        constraints: ['The number of nodes in both lists is in the range [0, 50].'],
        examples: [{ input: 'l1 = [1,2,4], l2 = [1,3,4]', output: '[1,1,2,3,4,4]', explanation: 'Merged sorted list.' }],
        starterCode: {
          javascript: 'function mergeTwoLists(l1, l2) {}',
          python: 'def mergeTwoLists(self, l1, l2):'
        },
        publicationStatus: 'draft'
      };

      const res = await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send(newProblem)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.slug).toBe('merge-two-sorted-lists');
      expect(res.body.data.publicationStatus).toBe('draft');
    });

    it('allows admin to publish a draft problem', async () => {
      const problem = await Problem.findOne({ slug: 'merge-two-sorted-lists' });

      const res = await request(app)
        .patch(`/api/problems/${problem._id}/publication`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ publicationStatus: 'published' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.publicationStatus).toBe('published');

      // Now visible in public listing
      const publicRes = await request(app).get('/api/problems?search=Merge').expect(200);
      expect(publicRes.body.data.some((p) => p.slug === 'merge-two-sorted-lists')).toBe(true);
    });

    it('allows admin to update problem details', async () => {
      const problem = await Problem.findOne({ slug: 'merge-two-sorted-lists' });

      const res = await request(app)
        .put(`/api/problems/${problem._id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          title: 'Merge Two Sorted Lists Updated',
          slug: 'merge-two-sorted-lists',
          difficulty: 'Medium',
          description: 'Updated problem description'
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.difficulty).toBe('Medium');
      expect(res.body.data.title).toBe('Merge Two Sorted Lists Updated');
    });

    it('allows admin to fetch all problems including drafts for management', async () => {
      const res = await request(app)
        .get('/api/problems/admin/all')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.some((p) => p.slug === 'alien-dictionary-draft')).toBe(true);
    });

    it('allows admin to delete a problem with no submissions', async () => {
      const problem = await Problem.findOne({ slug: 'merge-two-sorted-lists' });

      const res = await request(app)
        .delete(`/api/problems/${problem._id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.deleted).toBe(true);

      const check = await Problem.findById(problem._id);
      expect(check).toBeNull();
    });

    it('allows admin to fetch a single problem with judge test cases via GET /api/problems/admin/:id', async () => {
      const twoSum = await Problem.findOne({ slug: 'two-sum' });

      const res = await request(app)
        .get(`/api/problems/admin/${twoSum._id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.slug).toBe('two-sum');
      expect(Array.isArray(res.body.data.judgeTestCases)).toBe(true);
      expect(res.body.data.judgeTestCases.length).toBeGreaterThan(0);
      expect(res.body.data.judgeTestCases[0]).toHaveProperty('input');
      expect(res.body.data.judgeTestCases[0]).toHaveProperty('expectedOutput');
    });

    it('forbids normal user or unauthenticated client from accessing GET /api/problems/admin/:id', async () => {
      const twoSum = await Problem.findOne({ slug: 'two-sum' });

      // Unauthenticated -> 401
      await request(app)
        .get(`/api/problems/admin/${twoSum._id}`)
        .expect(401);

      // Normal authenticated user -> 403
      const regularRes = await request(app)
        .get(`/api/problems/admin/${twoSum._id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${userToken}`])
        .expect(403);

      expect(regularRes.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');
    });

    it('prevents deleting a problem with submission history unless force=true', async () => {
      const targetProb = await Problem.findOne({ slug: 'two-sum' });

      // Create a submission record referencing two-sum
      await Submission.create({
        userId: new mongoose.Types.ObjectId(),
        problemId: targetProb._id,
        language: 'javascript',
        sourceCode: 'function twoSum() {}',
        status: 'Accepted'
      });

      // Attempt deletion without force -> 409 Conflict
      const rejectRes = await request(app)
        .delete(`/api/problems/${targetProb._id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(409);

      expect(rejectRes.body.success).toBe(false);
      expect(rejectRes.body.error.code).toBe('PROBLEM_HAS_SUBMISSIONS');
      expect(rejectRes.body.error.message).toContain('submission record(s)');

      // Problem must still exist in DB
      const stillExists = await Problem.findById(targetProb._id);
      expect(stillExists).not.toBeNull();
    });

    it('allows deleting a problem with submissions when force=true is explicitly confirmed', async () => {
      const targetProb = await Problem.findOne({ slug: 'two-sum' });

      const res = await request(app)
        .delete(`/api/problems/${targetProb._id}?force=true`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.deleted).toBe(true);
      expect(res.body.data.submissionsDeleted).toBeGreaterThanOrEqual(1);

      const check = await Problem.findById(targetProb._id);
      expect(check).toBeNull();
    });

    it('creates audit log entries and allows admin to retrieve them via GET /api/problems/admin/audit-logs', async () => {
      const res = await request(app)
        .get('/api/problems/admin/audit-logs?page=1&limit=20')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body).toHaveProperty('meta');
      expect(res.body.meta).toHaveProperty('totalItems');

      const actions = res.body.data.map((l) => l.action);
      expect(actions).toContain('DELETE_PROBLEM');
    });

    it('forbids non-admin users from accessing administrative audit logs', async () => {
      await request(app)
        .get('/api/problems/admin/audit-logs')
        .expect(401);

      await request(app)
        .get('/api/problems/admin/audit-logs')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${userToken}`])
        .expect(403);
    });

    it('validates administrative problem payloads and rejects malformed inputs', async () => {
      // Missing title
      await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ slug: 'valid-slug', difficulty: 'Easy', description: 'desc' })
        .expect(400);

      // Invalid difficulty
      await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ title: 'Test', slug: 'valid-slug', difficulty: 'Extreme', description: 'desc' })
        .expect(400);

      // Malformed slug
      await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ title: 'Test', slug: 'INVALID SLUG WITH SPACES', difficulty: 'Easy', description: 'desc' })
        .expect(400);
    });

    it('provisions administrator accounts securely without hardcoding credentials', async () => {
      const result = await createOrPromoteAdmin({
        email: 'newadmin@codearena.dev',
        username: 'super_admin_test',
        password: 'SecureAdminPassword123!',
        name: 'Super Admin Test'
      });

      expect(result.action).toBe('created');
      expect(result.user.role).toBe('admin');
      expect(result.user.email).toBe('newadmin@codearena.dev');
      expect(result.user).not.toHaveProperty('passwordHash');

      // Create an existing regular user first
      await User.create({
        name: 'Alex Chen',
        username: 'alex_coder',
        email: 'alex@codearena.dev',
        passwordHash: 'dummyhash',
        role: 'user'
      });

      // Promoting existing user
      const promoteResult = await createOrPromoteAdmin({
        email: 'alex@codearena.dev',
        username: 'alex_coder'
      });

      expect(promoteResult.action).toBe('promoted');
      expect(promoteResult.user.role).toBe('admin');
    });
  });

  describe('Phase 06: Catalogue Filtering, Sorting, Facets & Acceptance Reliability', () => {
    it('rejects invalid status, sort, and bookmarked query parameters', async () => {
      const badStatus = await request(app).get('/api/problems?status=completed').expect(400);
      expect(badStatus.body.error.code).toBe('VALIDATION_ERROR');

      const badSort = await request(app).get('/api/problems?sort=random_order').expect(400);
      expect(badSort.body.error.code).toBe('VALIDATION_ERROR');

      const badBookmark = await request(app).get('/api/problems?bookmarked=maybe').expect(400);
      expect(badBookmark.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns published topic and difficulty facets in meta without draft counts', async () => {
      const res = await request(app).get('/api/problems?limit=5').expect(200);
      expect(res.body.meta).toHaveProperty('facets');
      const { topics, difficulties } = res.body.meta.facets;

      expect(Array.isArray(topics)).toBe(true);
      expect(topics.length).toBeGreaterThan(0);
      expect(topics[0]).toHaveProperty('name');
      expect(topics[0]).toHaveProperty('count');

      const publishedTotal = difficulties.Easy + difficulties.Medium + difficulties.Hard;
      expect(publishedTotal).toBe(res.body.meta.totalItems);
    });

    it('sorts problems by title, difficulty rank (Easy -> Medium -> Hard), and acceptance rate', async () => {
      const titleAsc = await request(app).get('/api/problems?sort=title_asc&limit=5').expect(200);
      const titles = titleAsc.body.data.map((p) => p.title);
      const sortedTitles = [...titles].sort((a, b) => a.localeCompare(b));
      expect(titles).toEqual(sortedTitles);

      const diffRank = { Easy: 1, Medium: 2, Hard: 3 };
      const diffAsc = await request(app).get('/api/problems?sort=difficulty_asc&limit=30').expect(200);
      const ascRanks = diffAsc.body.data.map((p) => diffRank[p.difficulty]);
      for (let i = 1; i < ascRanks.length; i++) {
        expect(ascRanks[i]).toBeGreaterThanOrEqual(ascRanks[i - 1]);
      }

      const diffDesc = await request(app).get('/api/problems?sort=difficulty_desc&limit=30').expect(200);
      const descRanks = diffDesc.body.data.map((p) => diffRank[p.difficulty]);
      for (let i = 1; i < descRanks.length; i++) {
        expect(descRanks[i]).toBeLessThanOrEqual(descRanks[i - 1]);
      }

      const accDesc = await request(app).get('/api/problems?sort=acceptance_desc&limit=10').expect(200);
      const reliableRates = accDesc.body.data
        .filter((p) => p.hasReliableAcceptance)
        .map((p) => p.acceptanceRate);
      for (let i = 1; i < reliableRates.length; i++) {
        expect(reliableRates[i]).toBeLessThanOrEqual(reliableRates[i - 1]);
      }
    });

    it('marks acceptanceRate as null when a problem has zero submissions and places it after reliable data when sorting by acceptance', async () => {
      const zeroSubProb = await Problem.create({
        title: 'AAA Zero Submission Problem',
        slug: 'aaa-zero-submission-problem',
        difficulty: 'Easy',
        topics: ['Arrays & Hashing'],
        description: 'Fresh problem without submissions yet.',
        publicationStatus: 'published',
        submissionCount: 0,
        acceptedCount: 0,
        acceptanceRate: 0
      });

      try {
        const res = await request(app)
          .get('/api/problems?sort=acceptance_asc&limit=50')
          .expect(200);

        const found = res.body.data.find((p) => p.slug === zeroSubProb.slug);
        expect(found).toBeDefined();
        expect(found.acceptanceRate).toBeNull();
        expect(found.hasReliableAcceptance).toBe(false);

        const lastItem = res.body.data[res.body.data.length - 1];
        expect(lastItem.slug).toBe(zeroSubProb.slug);
      } finally {
        await Problem.deleteOne({ _id: zeroSubProb._id });
      }
    });

    it('filters by user completion status (solved, attempted, unsolved), bookmarked, and preserves filters with pagination', async () => {
      const filterUser = await User.create({
        username: 'catalog_filter_user',
        email: 'catalog_filter_user@example.com',
        passwordHash: 'hash',
        role: 'user'
      });
      const token = signJwtToken({ sub: filterUser._id.toString(), role: 'user' });

      const allPublished = await Problem.find({ publicationStatus: 'published' }).limit(4).lean();
      await ProblemProgress.create([
        { userId: filterUser._id, problemId: allPublished[0]._id, status: 'Solved', solvedAt: new Date() },
        { userId: filterUser._id, problemId: allPublished[1]._id, status: 'Attempted' }
      ]);
      await Bookmark.create([
        { userId: filterUser._id, problemId: allPublished[0]._id },
        { userId: filterUser._id, problemId: allPublished[2]._id }
      ]);

      // Solved only
      const solvedRes = await request(app)
        .get('/api/problems?status=solved')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${token}`])
        .expect(200);
      expect(solvedRes.body.data.length).toBe(1);
      expect(solvedRes.body.data[0]._id).toBe(allPublished[0]._id.toString());
      expect(solvedRes.body.data[0].status).toBe('Solved');
      expect(solvedRes.body.data[0].isBookmarked).toBe(true);

      // Attempted only
      const attemptedRes = await request(app)
        .get('/api/problems?status=attempted')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${token}`])
        .expect(200);
      expect(attemptedRes.body.data.length).toBe(1);
      expect(attemptedRes.body.data[0]._id).toBe(allPublished[1]._id.toString());
      expect(attemptedRes.body.data[0].status).toBe('Attempted');

      // Unsolved only + Bookmarked only intersection
      const unsolvedBookmarkedRes = await request(app)
        .get('/api/problems?status=unsolved&bookmarked=true')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${token}`])
        .expect(200);
      expect(unsolvedBookmarkedRes.body.data.length).toBe(1);
      expect(unsolvedBookmarkedRes.body.data[0]._id).toBe(allPublished[2]._id.toString());
      expect(unsolvedBookmarkedRes.body.data[0].status).toBe('Unsolved');
      expect(unsolvedBookmarkedRes.body.data[0].isBookmarked).toBe(true);

      // Guest requesting status=solved gets empty results cleanly
      const guestSolved = await request(app).get('/api/problems?status=solved').expect(200);
      expect(guestSolved.body.data).toEqual([]);
      expect(guestSolved.body.meta.totalItems).toBe(0);

      // Combined difficulty filter + pagination keeps filter constraints on page 2
      const diffPage2 = await request(app)
        .get('/api/problems?difficulty=Easy&limit=2&page=2&sort=title_asc')
        .expect(200);
      expect(diffPage2.body.meta.page).toBe(2);
      expect(diffPage2.body.data.every((p) => p.difficulty === 'Easy')).toBe(true);
    });
  });

  describe('Phase 07: Problem Details, Formats, Explanation, Related Problems & Hidden Case Protection', () => {
    it('returns inputFormat, outputFormat, explanation, and safe published relatedProblems by slug', async () => {
      const res = await request(app).get('/api/problems/valid-parentheses').expect(200);
      const data = res.body.data;

      expect(data.inputFormat).toEqual(expect.any(String));
      expect(data.inputFormat.length).toBeGreaterThan(10);
      expect(data.outputFormat).toEqual(expect.any(String));
      expect(data.outputFormat.length).toBeGreaterThan(10);
      expect(data.explanation).toEqual(expect.any(String));
      expect(data.explanation.length).toBeGreaterThan(10);
      expect(data.hasReliableAcceptance).toBe(true);
      expect(data.acceptanceRate).toBe(40.8);
      expect(data).not.toHaveProperty('judgeTestCases');

      expect(Array.isArray(data.relatedProblems)).toBe(true);
      expect(data.relatedProblems.length).toBeGreaterThan(0);
      expect(data.relatedProblems.length).toBeLessThanOrEqual(4);

      for (const rel of data.relatedProblems) {
        expect(rel.slug).not.toBe('valid-parentheses');
        expect(rel.slug).not.toBe('alien-dictionary-draft');
        expect(rel).toHaveProperty('title');
        expect(rel).toHaveProperty('difficulty');
        expect(rel).toHaveProperty('status');
        expect(rel).not.toHaveProperty('judgeTestCases');
      }
    });

    it('annotates solved status, bookmark state, and related problem statuses for authenticated users', async () => {
      const detailUser = await User.create({
        username: 'detail_viewer',
        email: 'detail_viewer@example.com',
        passwordHash: 'hash',
        role: 'user'
      });
      const token = signJwtToken({ sub: detailUser._id.toString(), role: 'user' });

      const mainProb = await Problem.findOne({ slug: 'valid-parentheses' });
      const relatedTarget = await Problem.findOne({ slug: 'trapping-rain-water' });

      await ProblemProgress.create([
        { userId: detailUser._id, problemId: mainProb._id, status: 'Solved', solvedAt: new Date() },
        { userId: detailUser._id, problemId: relatedTarget._id, status: 'Solved', solvedAt: new Date() }
      ]);
      await Bookmark.create({ userId: detailUser._id, problemId: mainProb._id });

      const res = await request(app)
        .get('/api/problems/valid-parentheses')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${token}`])
        .expect(200);

      expect(res.body.data.status).toBe('Solved');
      expect(res.body.data.userProgress.status).toBe('Solved');
      expect(res.body.data.isBookmarked).toBe(true);

      const relatedMatch = res.body.data.relatedProblems.find(
        (r) => r.slug === 'trapping-rain-water'
      );
      expect(relatedMatch).toBeDefined();
      expect(relatedMatch.status).toBe('Solved');
    });

    it('validates optional inputFormat, outputFormat, and explanation fields on admin payloads', async () => {
      const adminUser = await User.findOne({ email: 'prob_admin@example.com' });
      const adminToken = signJwtToken({ sub: adminUser._id.toString(), role: 'admin' });

      const res = await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          title: 'Invalid Format Field Test',
          slug: 'invalid-format-field-test',
          difficulty: 'Easy',
          description: 'Test',
          inputFormat: 12345
        })
        .expect(400);

      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Phase 14: Problem & Test Case Management, Limits, Draft Protection & Admin CRUD', () => {
    let adminToken;
    let regularToken;

    beforeAll(async () => {
      const adminUser = await User.findOne({ email: 'prob_admin@example.com' });
      adminToken = signJwtToken({ sub: adminUser._id.toString(), role: 'admin' });

      const regularUser = await User.findOne({ email: 'regular_dev@example.com' });
      regularToken = signJwtToken({ sub: regularUser._id.toString(), role: 'user' });
    });

    it('creates a draft problem with all Phase 14 fields, prevents duplicate slugs, and keeps drafts & test cases hidden from public APIs', async () => {
      const payload = {
        title: 'Range Sum Query Phase 14',
        slug: 'range-sum-query-p14',
        difficulty: 'Medium',
        topics: ['Arrays & Hashing', 'Prefix Sum'],
        description: 'Compute prefix sums efficiently for multiple range queries.',
        inputFormat: 'First line contains array nums; second line contains bounds [l, r].',
        outputFormat: 'Single integer sum.',
        explanation: 'Build prefix sums in O(n) and answer each query in O(1).',
        constraints: ['1 <= nums.length <= 10^5'],
        examples: [{ input: 'nums = [1, 2, 3], range = [0, 2]', output: '6', explanation: '1 + 2 + 3 = 6' }],
        starterCode: {
          javascript: 'function rangeSum(nums, l, r) {}',
          python: 'class Solution:\n    def rangeSum(self, nums, l, r): pass',
          cpp: 'class Solution {};',
          java: 'class Solution {}'
        },
        timeLimitMs: 3000,
        memoryLimitMb: 256,
        publicationStatus: 'draft',
        judgeTestCases: [
          { input: '[1,2,3]\n0\n2', expectedOutput: '6', isHidden: false },
          { input: '[10,-5,7]\n1\n2', expectedOutput: '2', isHidden: true }
        ]
      };

      const createRes = await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send(payload)
        .expect(201);

      const created = createRes.body.data;
      expect(created.timeLimitMs).toBe(3000);
      expect(created.memoryLimitMb).toBe(256);
      expect(created.inputFormat).toContain('array nums');
      expect(created.outputFormat).toBe('Single integer sum.');
      expect(created.publicationStatus).toBe('draft');

      // Duplicate slug rejected cleanly with 409 DUPLICATE_SLUG
      const dupRes = await request(app)
        .post('/api/problems')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send(payload)
        .expect(409);
      expect(dupRes.body.error.code).toBe('DUPLICATE_SLUG');

      // Draft problem is hidden from public catalog, public slug endpoint, and regular user code runs
      await request(app).get('/api/problems/range-sum-query-p14').expect(404);
      const listRes = await request(app).get('/api/problems?search=Range%20Sum%20Query').expect(200);
      expect(listRes.body.data).toHaveLength(0);

      await request(app)
        .post('/api/submissions/run')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${regularToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          problemId: created._id,
          language: 'javascript',
          sourceCode: 'function rangeSum() { return 6; }'
        })
        .expect(404);
    });

    it('restricts test-case management endpoints strictly to admins and supports add, edit, visibility toggle, and delete', async () => {
      const prob = await Problem.findOne({ slug: 'range-sum-query-p14' });

      // Non-admin & unauthenticated requests rejected
      await request(app).get(`/api/problems/admin/${prob._id}/test-cases`).expect(401);
      await request(app)
        .get(`/api/problems/admin/${prob._id}/test-cases`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${regularToken}`])
        .expect(403);
      await request(app)
        .post(`/api/problems/admin/${prob._id}/test-cases`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${regularToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ input: '1', expectedOutput: '1', isHidden: false })
        .expect(403);

      // Admin retrieves full test cases + counts
      const listRes = await request(app)
        .get(`/api/problems/admin/${prob._id}/test-cases`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .expect(200);
      expect(listRes.body.data.summary).toEqual({ total: 2, sample: 1, hidden: 1 });
      expect(listRes.body.data.testCases).toHaveLength(2);

      // Admin validation rejects blank expectedOutput
      await request(app)
        .post(`/api/problems/admin/${prob._id}/test-cases`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ input: '[1]\n0\n0', expectedOutput: '   ', isHidden: true })
        .expect(400);

      // Admin adds a new hidden test case
      const addRes = await request(app)
        .post(`/api/problems/admin/${prob._id}/test-cases`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ input: '[5,5,5]\n0\n2', expectedOutput: '15', isHidden: true })
        .expect(201);
      expect(addRes.body.data.summary).toEqual({ total: 3, sample: 1, hidden: 2 });
      expect(addRes.body.data.addedIndex).toBe(2);

      // Admin edits test case #2 and marks it as Sample (isHidden: false)
      const editRes = await request(app)
        .put(`/api/problems/admin/${prob._id}/test-cases/2`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ input: '[5,5,5]\n0\n1', expectedOutput: '10', isHidden: false })
        .expect(200);
      expect(editRes.body.data.summary).toEqual({ total: 3, sample: 2, hidden: 1 });
      expect(editRes.body.data.testCases[2].expectedOutput).toBe('10');
      expect(editRes.body.data.testCases[2].isHidden).toBe(false);

      // Admin deletes a test case on draft problem
      const delRes = await request(app)
        .delete(`/api/problems/admin/${prob._id}/test-cases/2`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);
      expect(delRes.body.data.summary).toEqual({ total: 2, sample: 1, hidden: 1 });
    });

    it('supports editing limits, publishing, protecting last test case while published, omitting judgeTestCases publicly, and deleting', async () => {
      const prob = await Problem.findOne({ slug: 'range-sum-query-p14' });

      // Edit limits & description
      const editRes = await request(app)
        .put(`/api/problems/${prob._id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          title: 'Range Sum Query Edited',
          slug: 'range-sum-query-p14',
          difficulty: 'Hard',
          description: 'Updated description with tight time limit.',
          inputFormat: 'Updated input format',
          outputFormat: 'Updated output format',
          timeLimitMs: 1500,
          memoryLimitMb: 64
        })
        .expect(200);
      expect(editRes.body.data.timeLimitMs).toBe(1500);
      expect(editRes.body.data.memoryLimitMb).toBe(64);
      expect(editRes.body.data.difficulty).toBe('Hard');

      // Publish problem
      const pubRes = await request(app)
        .patch(`/api/problems/${prob._id}/publication`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ publicationStatus: 'published' })
        .expect(200);
      expect(pubRes.body.data.publicationStatus).toBe('published');

      // Public slug endpoint returns published problem & limits, NEVER judgeTestCases
      const publicDetail = await request(app).get('/api/problems/range-sum-query-p14').expect(200);
      expect(publicDetail.body.data.timeLimitMs).toBe(1500);
      expect(publicDetail.body.data.memoryLimitMb).toBe(64);
      expect(publicDetail.body.data.inputFormat).toBe('Updated input format');
      expect(publicDetail.body.data).not.toHaveProperty('judgeTestCases');

      // Admin list includes safe sample/hidden counts without leaking judgeTestCases array
      const adminListRes = await request(app)
        .get('/api/problems/admin/all?search=range-sum-query-p14')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .expect(200);
      const listed = adminListRes.body.data.find((p) => p.slug === 'range-sum-query-p14');
      expect(listed).toBeDefined();
      expect(listed).not.toHaveProperty('judgeTestCases');
      expect(listed.sampleTestCases).toBe(1);
      expect(listed.hiddenTestCases).toBe(1);

      // Deleting one test case works, deleting the final test case on a published problem returns 409
      await request(app)
        .delete(`/api/problems/admin/${prob._id}/test-cases/1`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);

      const lastDelRes = await request(app)
        .delete(`/api/problems/admin/${prob._id}/test-cases/0`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(409);
      expect(lastDelRes.body.error.code).toBe('LAST_TEST_CASE_PUBLISHED');

      // Admin deletes the problem cleanly
      await request(app)
        .delete(`/api/problems/${prob._id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${adminToken}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(200);

      await request(app).get('/api/problems/range-sum-query-p14').expect(404);
    });
  });
});


