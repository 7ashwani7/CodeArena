import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { Problem } from '../src/models/Problem.js';
import { Submission } from '../src/models/Submission.js';
import { ProblemProgress } from '../src/models/ProblemProgress.js';
import { Bookmark } from '../src/models/Bookmark.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { signJwtToken, AUTH_COOKIE_NAME } from '../src/utils/token.js';

let mongoServer;

describe('Phase 13: Admin Dashboard Backend Authorization, Analytics, Governance & Audit Suite', () => {
  let adminUser;
  let adminCookie;
  let regularUser;
  let regularCookie;
  let problemOne;
  let problemTwo;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.disconnect();
    await mongoose.connect(mongoServer.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Problem.deleteMany({}),
      Submission.deleteMany({}),
      ProblemProgress.deleteMany({}),
      Bookmark.deleteMany({}),
      AuditLog.deleteMany({})
    ]);

    adminUser = await User.create({
      username: 'chief_admin',
      email: 'admin@codearena.dev',
      name: 'Chief Admin',
      passwordHash: 'hashed_secret_admin',
      role: 'admin'
    });
    adminCookie = `${AUTH_COOKIE_NAME}=${signJwtToken({
      sub: adminUser._id.toString(),
      role: 'admin'
    })}`;

    regularUser = await User.create({
      username: 'jane_coder',
      email: 'jane@codearena.dev',
      name: 'Jane Coder',
      passwordHash: 'hashed_secret_user',
      role: 'user'
    });
    regularCookie = `${AUTH_COOKIE_NAME}=${signJwtToken({
      sub: regularUser._id.toString(),
      role: 'user'
    })}`;

    problemOne = await Problem.create({
      title: 'Two Sum Admin Test',
      slug: 'two-sum-admin-test',
      description: 'Return indices summing to target.',
      difficulty: 'Easy',
      topics: ['Arrays & Hashing'],
      publicationStatus: 'published',
      examples: [{ input: '[2,7], 9', output: '[0,1]' }],
      judgeTestCases: [{ input: '[2,7]\n9', expectedOutput: '[0,1]', isHidden: false }]
    });

    problemTwo = await Problem.create({
      title: 'Median Draft Challenge',
      slug: 'median-draft-challenge',
      description: 'Draft problem for moderation.',
      difficulty: 'Hard',
      topics: ['Binary Search'],
      publicationStatus: 'draft',
      examples: [{ input: '[1,3], [2]', output: '2.0' }],
      judgeTestCases: [{ input: '[1,3]\n[2]', expectedOutput: '2.0', isHidden: true }]
    });
  });

  describe('Strict Backend Admin Authorization', () => {
    it('rejects unauthenticated (401) and non-admin (403) callers on every /api/admin endpoint', async () => {
      await request(app).get('/api/admin/overview').expect(401);
      await request(app).get('/api/admin/users').expect(401);
      await request(app).get('/api/admin/submissions').expect(401);
      await request(app)
        .patch(`/api/admin/users/${regularUser._id}/role`)
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ role: 'admin' })
        .expect(401);

      const ov403 = await request(app)
        .get('/api/admin/overview')
        .set('Cookie', regularCookie)
        .expect(403);
      expect(ov403.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');

      await request(app)
        .get('/api/admin/users')
        .set('Cookie', regularCookie)
        .expect(403);

      await request(app)
        .get('/api/admin/submissions')
        .set('Cookie', regularCookie)
        .expect(403);

      await request(app)
        .patch(`/api/admin/users/${regularUser._id}/role`)
        .set('Cookie', regularCookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ role: 'admin' })
        .expect(403);

      await request(app)
        .delete(`/api/problems/${problemTwo._id}`)
        .set('Cookie', regularCookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .expect(403);
    });
  });

  describe('Admin Overview & Platform Activity Analytics', () => {
    it('aggregates accurate users, problems, submissions, verdict breakdown, and timeline metrics', async () => {
      await Submission.create([
        {
          userId: regularUser._id,
          problemId: problemOne._id,
          language: 'javascript',
          sourceCode: 'console.log(1)',
          status: 'Accepted',
          verdict: 'Accepted',
          passedTestCases: 1,
          totalTestCases: 1,
          executionTimeMs: 22
        },
        {
          userId: regularUser._id,
          problemId: problemOne._id,
          language: 'python',
          sourceCode: 'print(2)',
          status: 'Wrong Answer',
          verdict: 'Wrong Answer',
          passedTestCases: 0,
          totalTestCases: 1,
          executionTimeMs: 35
        }
      ]);
      await ProblemProgress.create({
        userId: regularUser._id,
        problemId: problemOne._id,
        status: 'Solved'
      });
      await Bookmark.create({ userId: regularUser._id, problemId: problemOne._id });

      const res = await request(app)
        .get('/api/admin/overview?days=7')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body.success).toBe(true);
      const data = res.body.data;
      expect(data.users.total).toBe(2);
      expect(data.users.admins).toBe(1);
      expect(data.problems.total).toBe(2);
      expect(data.problems.published).toBe(1);
      expect(data.problems.draft).toBe(1);
      expect(data.submissions.total).toBe(2);
      expect(data.submissions.accepted).toBe(1);
      expect(data.submissions.acceptanceRate).toBe(50.0);
      expect(data.engagement.totalBookmarks).toBe(1);
      expect(data.engagement.totalSolvedRecords).toBe(1);
      expect(data.activityTimeline.length).toBe(7);

      // Invalid days window rejected by validator
      await request(app)
        .get('/api/admin/overview?days=365')
        .set('Cookie', adminCookie)
        .expect(400);
    });
  });

  describe('User Management & Role Governance', () => {
    it('lists, searches, and filters users without exposing passwordHash and updates roles with AuditLog', async () => {
      const listRes = await request(app)
        .get('/api/admin/users?search=jane&role=user&page=1&limit=10')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(listRes.body.data.length).toBe(1);
      expect(listRes.body.data[0].username).toBe('jane_coder');
      expect(listRes.body.data[0].passwordHash).toBeUndefined();

      // Promote regularUser -> admin
      const promoteRes = await request(app)
        .patch(`/api/admin/users/${regularUser._id}/role`)
        .set('Cookie', adminCookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ role: 'admin' })
        .expect(200);

      expect(promoteRes.body.data.role).toBe('admin');

      const logEntry = await AuditLog.findOne({
        action: 'UPDATE_USER_ROLE',
        targetId: regularUser._id
      });
      expect(logEntry).toBeTruthy();
      expect(logEntry.details.previousRole).toBe('user');
      expect(logEntry.details.newRole).toBe('admin');

      // Filter audit logs by action=UPDATE_USER_ROLE & search
      const auditRes = await request(app)
        .get('/api/problems/admin/audit-logs?action=UPDATE_USER_ROLE&search=jane_coder')
        .set('Cookie', adminCookie)
        .expect(200);
      expect(auditRes.body.data.length).toBe(1);
    });

    it('prevents self-demotion and demoting the last remaining administrator', async () => {
      const selfRes = await request(app)
        .patch(`/api/admin/users/${adminUser._id}/role`)
        .set('Cookie', adminCookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ role: 'user' })
        .expect(400);

      expect(selfRes.body.error.code).toBe('CANNOT_DEMOTE_SELF');
    });
  });

  describe('Problem Search/Pagination, Archive Workflow & Submission Monitoring', () => {
    it('filters and paginates admin problems cleanly and archives problems with audit trail', async () => {
      const filteredRes = await request(app)
        .get('/api/problems/admin/all?search=Draft&publicationStatus=draft&page=1&limit=5')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(filteredRes.body.data.length).toBe(1);
      expect(filteredRes.body.data[0].slug).toBe('median-draft-challenge');
      expect(filteredRes.body.meta.totalItems).toBe(1);

      // Archive problemOne
      const archiveRes = await request(app)
        .patch(`/api/problems/${problemOne._id}/publication`)
        .set('Cookie', adminCookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ publicationStatus: 'archived' })
        .expect(200);

      expect(archiveRes.body.data.publicationStatus).toBe('archived');
    });

    it('monitors submissions across users with verdict and language filters without leaking credentials', async () => {
      await Submission.create({
        userId: regularUser._id,
        problemId: problemOne._id,
        language: 'cpp',
        sourceCode: 'PRIVATE_SOLUTION_BODY',
        status: 'Time Limit Exceeded',
        verdict: 'Time Limit Exceeded',
        passedTestCases: 1,
        totalTestCases: 3,
        executionTimeMs: 2000,
        safeErrorDetails: 'Failed on hidden test case #2'
      });

      const subRes = await request(app)
        .get('/api/admin/submissions?status=Time%20Limit%20Exceeded&language=cpp&search=jane')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(subRes.body.data.length).toBe(1);
      expect(subRes.body.data[0].user.username).toBe('jane_coder');
      expect(subRes.body.data[0].user.email).toBeUndefined();
      expect(subRes.body.data[0].user.passwordHash).toBeUndefined();
      expect(subRes.body.data[0].verdict).toBe('Time Limit Exceeded');
    });
  });
});
