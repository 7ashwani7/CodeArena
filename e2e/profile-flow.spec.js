import { test, expect } from '@playwright/test';

const PUBLIC_PROFILE_DATA = {
  profile: {
    id: 'usr_public_1',
    name: 'Alex Chen',
    username: 'alex_coder',
    avatar: '',
    avatarUrl: '',
    bio: 'Systems and algorithms enthusiast sharing verified CodeArena progress.',
    targetRole: 'Staff Backend Engineer',
    createdAt: '2026-01-15T10:00:00.000Z'
  },
  overview: {
    totalSolved: 12,
    totalProblems: 50,
    solvedPercentage: 24.0,
    difficultyStats: {
      easy: { solved: 7, total: 20 },
      medium: { solved: 4, total: 20 },
      hard: { solved: 1, total: 10 }
    },
    submissions: {
      total: 16,
      accepted: 12,
      acceptanceRate: 75.0,
      formula: '(acceptedSubmissions / totalSubmissions) * 100'
    }
  },
  codingActivity: {
    activeDays: 9,
    currentStreak: 4,
    longestStreak: 6,
    lastSubmittedAt: '2026-11-30T10:00:00.000Z',
    languagesBreakdown: [
      { language: 'javascript', count: 10, accepted: 8 },
      { language: 'cpp', count: 6, accepted: 4 }
    ]
  },
  topicProgress: [
    { topic: 'Arrays & Hashing', solved: 6, total: 12, percentage: 50 },
    { topic: 'Trees', solved: 3, total: 10, percentage: 30 }
  ],
  activity: [{ date: '2026-11-29', count: 4, accepted: 3 }],
  recentAcceptedSubmissions: []
};

test.describe('Phase 11 E2E: Public Shareable Profiles, Privacy & Profile Editing', () => {
  test('renders public shareable profile without leaking private data and paginates accepted submissions', async ({
    page
  }) => {
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'No session' } })
      });
    });

    await page.route('**/api/users/public/alex_coder/submissions*', async (route) => {
      const url = new URL(route.request().url());
      const reqPage = Number(url.searchParams.get('page') || 1);
      const items =
        reqPage === 1
          ? [
              {
                _id: 'pub_sub_1',
                problemId: {
                  _id: 'p1',
                  title: 'Two Sum',
                  slug: 'two-sum',
                  difficulty: 'Easy',
                  topics: ['Arrays & Hashing']
                },
                language: 'javascript',
                status: 'Accepted',
                verdict: 'Accepted',
                executionTimeMs: 32,
                memoryUsageKb: 14500,
                submittedAt: '2026-11-30T09:00:00.000Z'
              }
            ]
          : [
              {
                _id: 'pub_sub_2',
                problemId: {
                  _id: 'p2',
                  title: 'Merge Intervals',
                  slug: 'merge-intervals',
                  difficulty: 'Medium',
                  topics: ['Sorting']
                },
                language: 'cpp',
                status: 'Accepted',
                verdict: 'Accepted',
                executionTimeMs: 18,
                memoryUsageKb: 9200,
                submittedAt: '2026-11-29T09:00:00.000Z'
              }
            ];

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: items,
          meta: { page: reqPage, limit: 10, totalItems: 12, totalPages: 2 }
        })
      });
    });

    await page.route('**/api/users/public/alex_coder', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: PUBLIC_PROFILE_DATA })
      });
    });

    await page.goto('/u/alex_coder');

    await expect(page.getByRole('heading', { name: 'Alex Chen' })).toBeVisible();
    await expect(page.getByText('@alex_coder')).toBeVisible();
    await expect(page.getByText('4 days')).toBeVisible();
    await expect(page.getByText('75%')).toBeVisible();
    await expect(page.getByText('Arrays & Hashing').first()).toBeVisible();
    await expect(page.getByText('Two Sum')).toBeVisible();

    // Private controls/info must never appear on public view
    await expect(page.getByRole('button', { name: /Edit Profile/i })).toHaveCount(0);
    await expect(page.getByText('alex@codearena.dev')).toHaveCount(0);

    // Pagination page 2
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByText('Merge Intervals')).toBeVisible();
  });

  test('renders clean empty state when public username does not exist', async ({ page }) => {
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
    });
    await page.route('**/api/users/public/missing_dev_404', async (route) => {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: { code: 'USER_NOT_FOUND', message: 'User profile not found' }
        })
      });
    });

    await page.goto('/u/missing_dev_404');
    await expect(page.getByText('User Profile Not Found')).toBeVisible();
  });

  test('allows authenticated user to edit profile name, bio, and avatar URL on /profile', async ({
    page
  }) => {
    const mockOwner = {
      _id: 'usr_demo_101',
      username: 'alex_coder',
      name: 'Alex Chen',
      email: 'alex@codearena.dev',
      role: 'user',
      bio: 'Initial engineering bio',
      targetRole: 'Full-Stack Software Engineer',
      avatarUrl: '',
      createdAt: '2026-01-15T10:00:00.000Z'
    };

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { user: mockOwner } })
      });
    });

    await page.route('**/api/users/me/profile', async (route) => {
      if (route.request().method() === 'PUT') {
        const body = JSON.parse(route.request().postData() || '{}');
        Object.assign(mockOwner, body);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { ...mockOwner, avatar: body.avatarUrl || '' }
          })
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: mockOwner })
        });
      }
    });

    await page.route('**/api/users/me/progress', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            ...PUBLIC_PROFILE_DATA,
            overview: { ...PUBLIC_PROFILE_DATA.overview, bookmarkedCount: 3 },
            recentSubmissions: []
          }
        })
      });
    });

    await page.route('**/api/submissions/me*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [],
          meta: { page: 1, limit: 10, totalItems: 0, totalPages: 1 }
        })
      });
    });

    await page.goto('/profile');
    await expect(page.getByText('alex@codearena.dev')).toBeVisible();

    await page.getByRole('button', { name: /Edit Profile/i }).click();
    await page.getByLabel('Full Name').fill('Alex Chen Updated');
    await page.getByLabel('Avatar URL').fill('https://example.com/alex-avatar.png');
    await page.getByRole('button', { name: /Save Changes/i }).click();

    await expect(page.getByRole('heading', { name: 'Alex Chen Updated' })).toBeVisible();
  });
});
