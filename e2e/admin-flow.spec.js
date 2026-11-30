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
});
