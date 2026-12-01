import { test, expect } from '@playwright/test';

const ADMIN_USER = {
  _id: 'admin_1',
  username: 'admin_chief',
  name: 'Admin Chief',
  email: 'admin@codearena.dev',
  role: 'admin'
};

test.describe('Phase 13 E2E: Admin Dashboard Management, Monitoring & Audit Logs', () => {
  test('navigates Overview, Problem Search/Archive, User Role Promotion, Submission Monitoring, Activity, and Audit Logs', async ({
    page
  }) => {
    let problems = [
      {
        _id: 'prob_1',
        title: 'Two Sum',
        slug: 'two-sum',
        difficulty: 'Easy',
        topics: ['Arrays & Hashing'],
        publicationStatus: 'published',
        totalSubmissions: 18
      },
      {
        _id: 'prob_2',
        title: 'Coin Change',
        slug: 'coin-change',
        difficulty: 'Medium',
        topics: ['Dynamic Programming'],
        publicationStatus: 'draft',
        totalSubmissions: 0
      }
    ];

    let usersList = [
      {
        _id: 'usr_1',
        username: 'alex_coder',
        name: 'Alex Chen',
        email: 'alex@codearena.dev',
        role: 'user',
        solvedCount: 4,
        submissionCount: 9,
        createdAt: '2026-10-15T10:00:00.000Z'
      }
    ];

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { user: ADMIN_USER } })
      });
    });

    await page.route('**/api/auth/admin-check', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { authorized: true, user: ADMIN_USER } })
      });
    });

    await page.route('**/api/admin/overview*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            users: { total: 2, admins: 1, regularUsers: 1, activeInWindow: 2 },
            problems: {
              total: problems.length,
              published: problems.filter((p) => p.publicationStatus === 'published').length,
              draft: problems.filter((p) => p.publicationStatus === 'draft').length,
              archived: problems.filter((p) => p.publicationStatus === 'archived').length,
              topicCount: 2,
              topicsBreakdown: [{ topic: 'Arrays & Hashing', count: 1 }]
            },
            submissions: {
              total: 18,
              accepted: 12,
              acceptanceRate: 66.7,
              last24Hours: 4,
              verdictBreakdown: [{ verdict: 'Accepted', count: 12 }],
              languageBreakdown: [{ language: 'javascript', count: 18 }]
            },
            engagement: { totalBookmarks: 3, totalSolvedRecords: 10 },
            activityTimeline: [{ date: '2026-11-30', submissions: 4, accepted: 3, newUsers: 1 }],
            topProblems: [{ _id: 'prob_1', title: 'Two Sum', slug: 'two-sum', totalSubmissions: 18 }]
          }
        })
      });
    });

    await page.route('**/api/problems/admin/all*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: problems })
      });
    });

    await page.route('**/api/problems/*/publication', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      const probId = route.request().url().split('/').slice(-2)[0];
      problems = problems.map((p) =>
        p._id === probId ? { ...p, publicationStatus: body.publicationStatus } : p
      );
      const updated = problems.find((p) => p._id === probId);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: updated })
      });
    });

    await page.route('**/api/admin/users/*/role', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      const uid = route.request().url().split('/').slice(-2)[0];
      usersList = usersList.map((u) => (u._id === uid ? { ...u, role: body.role } : u));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: usersList.find((u) => u._id === uid) })
      });
    });

    await page.route('**/api/admin/users*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: usersList,
          meta: { page: 1, limit: 15, totalItems: usersList.length, totalPages: 1 }
        })
      });
    });

    await page.route('**/api/admin/submissions*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              _id: 'sub_mon_1',
              user: { _id: 'usr_1', username: 'alex_coder' },
              problem: { _id: 'prob_1', title: 'Two Sum', slug: 'two-sum' },
              verdict: 'Accepted',
              status: 'Accepted',
              passedTestCases: 4,
              totalTestCases: 4,
              language: 'javascript',
              executionTimeMs: 28,
              memoryUsageKb: 14000,
              submittedAt: '2026-11-30T10:00:00.000Z'
            }
          ],
          meta: { page: 1, limit: 15, totalItems: 1, totalPages: 1 }
        })
      });
    });

    await page.route('**/api/problems/admin/audit-logs*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              _id: 'log_1',
              action: 'TOGGLE_PUBLICATION',
              targetTitle: 'Two Sum',
              adminUsername: 'admin_chief',
              details: { previousStatus: 'published', newStatus: 'archived' },
              createdAt: '2026-11-30T10:00:00.000Z'
            }
          ],
          meta: { page: 1, limit: 15, totalItems: 1, totalPages: 1 }
        })
      });
    });

    await page.goto('/admin');

    // Overview KPIs visible
    await expect(page.getByText('Registered Users')).toBeVisible();
    await expect(page.getByText('66.7% acceptance · 4 in last 24h')).toBeVisible();

    // Search & filter problems + archive action
    await page.getByLabel('Search admin problems').fill('Two Sum');
    await expect(page.getByText('Coin Change')).toHaveCount(0);
    await page.getByRole('button', { name: 'Archive problem' }).click();
    await expect(page.getByText('archived', { exact: true })).toBeVisible();

    // User Management + confirmation dialog
    await page.getByRole('tab', { name: /User Management/i }).click();
    await expect(page.getByText('@alex_coder')).toBeVisible();
    await page.getByRole('button', { name: /Promote Admin/i }).click();
    await page.getByRole('button', { name: 'Confirm Promotion' }).click();

    // Submission Monitoring
    await page.getByRole('tab', { name: /Submission Monitoring/i }).click();
    await expect(page.getByText('4/4')).toBeVisible();

    // Platform Activity
    await page.getByRole('tab', { name: /Platform Activity/i }).click();
    await expect(page.getByText('Platform Activity Timeline')).toBeVisible();

    // Audit Logs
    await page.getByRole('tab', { name: /Audit & Activity Logs/i }).click();
    await expect(page.getByText('TOGGLE_PUBLICATION')).toBeVisible();
  });

  test('Phase 14 E2E: creates, edits, manages test cases, previews sample cases, publishes, and deletes a problem', async ({
    page
  }) => {
    let problems = [
      {
        _id: 'prob_seed_1',
        title: 'Two Sum',
        slug: 'two-sum',
        difficulty: 'Easy',
        topics: ['Arrays & Hashing'],
        publicationStatus: 'published',
        timeLimitMs: 2000,
        memoryLimitMb: 128,
        sampleTestCases: 1,
        hiddenTestCases: 1,
        totalTestCases: 2,
        totalSubmissions: 12
      }
    ];

    let testCasesByProblem = {
      prob_seed_1: [
        { input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
        { input: '[3,2,4]\n6', expectedOutput: '[1,2]', isHidden: true }
      ]
    };

    const fullProblemMap = {
      prob_seed_1: {
        ...problems[0],
        description: 'Return indices adding up to target.',
        inputFormat: 'nums and target',
        outputFormat: 'indices array',
        constraints: ['2 <= nums.length <= 10^4'],
        examples: [{ input: 'nums=[2,7], target=9', output: '[0,1]', explanation: '' }],
        starterCode: { javascript: 'function twoSum() {}', python: '', cpp: '', java: '' }
      }
    };

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { user: ADMIN_USER } })
      });
    });

    await page.route('**/api/auth/admin-check', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { authorized: true, user: ADMIN_USER } })
      });
    });

    await page.route('**/api/admin/overview*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            users: { total: 2, admins: 1, regularUsers: 1, activeInWindow: 1 },
            problems: {
              total: problems.length,
              published: problems.filter((p) => p.publicationStatus === 'published').length,
              draft: problems.filter((p) => p.publicationStatus === 'draft').length,
              archived: 0,
              topicCount: 1,
              topicsBreakdown: []
            },
            submissions: { total: 12, accepted: 8, acceptanceRate: 66.7, last24Hours: 2, verdictBreakdown: [], languageBreakdown: [] },
            engagement: { totalBookmarks: 1, totalSolvedRecords: 4 },
            activityTimeline: [],
            topProblems: []
          }
        })
      });
    });

    // Register broader wildcard routes first so more specific routes take LIFO precedence in Playwright
    await page.route('**/api/problems/*', async (route) => {
      const pid = route.request().url().split('/').pop().split('?')[0];
      if (route.request().method() === 'PUT') {
        const body = JSON.parse(route.request().postData() || '{}');
        problems = problems.map((p) => (p._id === pid ? { ...p, ...body } : p));
        fullProblemMap[pid] = { ...fullProblemMap[pid], ...body };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: problems.find((p) => p._id === pid) })
        });
      } else if (route.request().method() === 'DELETE') {
        problems = problems.filter((p) => p._id !== pid);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { deleted: true, id: pid } })
        });
      } else {
        await route.fallback();
      }
    });

    await page.route('**/api/problems/*/publication', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      const pid = route.request().url().split('/').slice(-2)[0];
      problems = problems.map((p) => (p._id === pid ? { ...p, publicationStatus: body.publicationStatus } : p));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: problems.find((p) => p._id === pid) })
      });
    });

    await page.route('**/api/problems/admin/*', async (route) => {
      const pid = route.request().url().split('/').pop().split('?')[0];
      const prob = fullProblemMap[pid];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { ...prob, judgeTestCases: testCasesByProblem[pid] || [] }
        })
      });
    });

    await page.route('**/api/problems/admin/all*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: problems })
      });
    });

    await page.route('**/api/problems/admin/*/test-cases', async (route) => {
      const parts = route.request().url().split('/');
      parts.pop(); // 'test-cases'
      const pid = parts.pop();
      const list = testCasesByProblem[pid] || [];

      if (route.request().method() === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        list.push({ input: body.input, expectedOutput: body.expectedOutput, isHidden: Boolean(body.isHidden) });
        testCasesByProblem[pid] = list;
      }

      const hidden = list.filter((tc) => tc.isHidden !== false).length;
      const sample = list.length - hidden;
      problems = problems.map((p) =>
        p._id === pid ? { ...p, sampleTestCases: sample, hiddenTestCases: hidden, totalTestCases: list.length } : p
      );

      await route.fulfill({
        status: route.request().method() === 'POST' ? 201 : 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            problemId: pid,
            title: fullProblemMap[pid]?.title || 'Problem',
            slug: fullProblemMap[pid]?.slug || 'problem',
            publicationStatus: 'draft',
            timeLimitMs: fullProblemMap[pid]?.timeLimitMs ?? 2000,
            memoryLimitMb: fullProblemMap[pid]?.memoryLimitMb ?? 128,
            testCases: list.map((tc, i) => ({ index: i, ...tc })),
            summary: { total: list.length, sample, hidden }
          }
        })
      });
    });

    await page.route('**/api/problems/admin/*/test-cases/*', async (route) => {
      const parts = route.request().url().split('/');
      const index = Number(parts.pop().split('?')[0]);
      parts.pop(); // 'test-cases'
      const pid = parts.pop();
      const list = testCasesByProblem[pid] || [];

      if (route.request().method() === 'PUT') {
        const body = JSON.parse(route.request().postData() || '{}');
        list[index] = { input: body.input, expectedOutput: body.expectedOutput, isHidden: Boolean(body.isHidden) };
      } else if (route.request().method() === 'DELETE') {
        list.splice(index, 1);
      }

      testCasesByProblem[pid] = list;
      const hidden = list.filter((tc) => tc.isHidden !== false).length;
      const sample = list.length - hidden;
      problems = problems.map((p) =>
        p._id === pid ? { ...p, sampleTestCases: sample, hiddenTestCases: hidden, totalTestCases: list.length } : p
      );

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            problemId: pid,
            title: fullProblemMap[pid]?.title || 'Problem',
            slug: fullProblemMap[pid]?.slug || 'problem',
            publicationStatus: 'draft',
            timeLimitMs: fullProblemMap[pid]?.timeLimitMs ?? 2000,
            memoryLimitMb: fullProblemMap[pid]?.memoryLimitMb ?? 128,
            testCases: list.map((tc, i) => ({ index: i, ...tc })),
            summary: { total: list.length, sample, hidden }
          }
        })
      });
    });

    await page.route('**/api/problems', async (route) => {
      if (route.request().method() === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        const created = {
          ...body,
          _id: 'prob_created_e2e',
          totalSubmissions: 0,
          sampleTestCases: 1,
          hiddenTestCases: 1,
          totalTestCases: 2
        };
        problems = [created, ...problems];
        fullProblemMap[created._id] = created;
        testCasesByProblem[created._id] = body.judgeTestCases || [];
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: created })
        });
      }
    });

    await page.goto('/admin');
    await expect(page.getByText('Two Sum')).toBeVisible();

    // 1. Create draft problem with Phase 14 fields
    await page.getByRole('button', { name: /Create Problem/i }).click();
    await page.getByLabel(/Title \*/i).fill('Prefix Range Sum');
    await page.getByLabel(/Time Limit \(ms\) \*/i).fill('3000');
    await page.getByLabel(/Memory Limit \(MB\) \*/i).fill('256');
    await page.getByLabel(/Publication Status \*/i).selectOption('draft');
    await page.getByLabel(/Problem Statement \/ Description \*/i).fill('Find sum over [l, r].');
    await page.getByLabel(/^Input Format$/i).fill('Array and two indices.');
    await page.getByLabel(/^Output Format$/i).fill('Integer range sum.');
    await page.getByRole('button', { name: /Save Problem/i }).click();

    await expect(page.getByText('Prefix Range Sum')).toBeVisible();

    // 1b. Edit created problem title & limits
    await page.getByRole('button', { name: 'Edit problem', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: /Edit Problem/i })).toBeVisible();
    await page.getByLabel(/Title \*/i).fill('Prefix Range Sum Updated');
    await page.getByRole('button', { name: /Update Problem/i }).click();
    await expect(page.getByText('Prefix Range Sum Updated')).toBeVisible();

    // 2. Manage Test Cases for new problem
    await page.getByRole('button', { name: 'Manage test cases', exact: true }).first().click();
    await expect(page.getByText(/Test Case Manager — Prefix Range Sum Updated/i)).toBeVisible();

    await page.getByLabel(/Standard Input \*/i).fill('[10,20]\n0\n1');
    await page.getByLabel(/Expected Output \*/i).fill('30');
    await page.getByRole('button', { name: /Add Test Case/i }).click();
    await expect(page.getByText('Test Case #3')).toBeVisible();

    await page.getByRole('button', { name: /Preview Sample/i }).click();
    await expect(page.getByLabel('Sample test cases preview')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();

    // 3. Publish and Delete created problem
    await page.getByRole('button', { name: 'Publish', exact: true }).first().click();
    await page.getByRole('button', { name: 'Delete problem', exact: true }).first().click();
    await page.getByRole('button', { name: 'Delete Problem', exact: true }).click();
    await expect(page.getByText('Prefix Range Sum Updated')).toHaveCount(0);
  });
});
