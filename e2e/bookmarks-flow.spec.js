import { test, expect } from '@playwright/test';

const INITIAL_BOOKMARKS = [
  {
    bookmarkId: 'bm_1',
    bookmarkedAt: '2026-11-28T10:00:00.000Z',
    problem: {
      _id: 'prob_1',
      title: 'Two Sum',
      slug: 'two-sum',
      difficulty: 'Easy',
      topics: ['Arrays & Hashing'],
      acceptanceRate: 54.0,
      submissionCount: 120,
      status: 'Solved',
      isBookmarked: true
    }
  },
  {
    bookmarkId: 'bm_2',
    bookmarkedAt: '2026-11-29T10:00:00.000Z',
    problem: {
      _id: 'prob_2',
      title: 'Coin Change',
      slug: 'coin-change',
      difficulty: 'Medium',
      topics: ['Dynamic Programming'],
      acceptanceRate: 43.2,
      submissionCount: 95,
      status: 'Unsolved',
      isBookmarked: true
    }
  }
];

test.describe('Phase 12 E2E: Saved Problems Page & Bookmark Filtering', () => {
  test('filters saved problems, shows solved statuses, and removes bookmark cleanly', async ({ page }) => {
    let savedList = [...INITIAL_BOOKMARKS];

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: {
              _id: 'usr_1',
              username: 'alex_coder',
              name: 'Alex Chen',
              email: 'alex@codearena.dev',
              role: 'user'
            }
          }
        })
      });
    });

    await page.route('**/api/users/me/bookmarks/*', async (route) => {
      if (route.request().method() === 'DELETE') {
        const problemId = route.request().url().split('/').pop();
        savedList = savedList.filter((item) => item.problem._id !== problemId);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { bookmarked: false, problemId } })
        });
      } else {
        await route.continue();
      }
    });

    await page.route('**/api/users/me/bookmarks*', async (route) => {
      const url = new URL(route.request().url());
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const difficulty = url.searchParams.get('difficulty') || '';
      const topic = url.searchParams.get('topic') || '';
      const status = url.searchParams.get('status') || '';

      const filtered = savedList.filter((item) => {
        if (search && !item.problem.title.toLowerCase().includes(search)) return false;
        if (difficulty && item.problem.difficulty !== difficulty) return false;
        if (topic && !item.problem.topics.includes(topic)) return false;
        if (status && item.problem.status !== status) return false;
        return true;
      });

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: filtered,
          meta: {
            page: 1,
            limit: 10,
            totalItems: filtered.length,
            totalPages: 1,
            facets: {
              topics: [
                { topic: 'Arrays & Hashing', count: 1 },
                { topic: 'Dynamic Programming', count: 1 }
              ],
              difficulties: { Easy: 1, Medium: 1, Hard: 0 },
              statuses: { Solved: 1, Attempted: 0, Unsolved: 1 },
              totalSaved: savedList.length
            }
          }
        })
      });
    });

    await page.goto('/bookmarks');

    await expect(page.getByRole('heading', { name: 'Saved Problems' })).toBeVisible();
    await expect(page.getByText('Two Sum')).toBeVisible();
    await expect(page.getByText('Coin Change')).toBeVisible();

    // Filter by Difficulty: Medium -> hides Two Sum, shows Coin Change
    await page.getByLabel('Filter bookmarks by difficulty').selectOption('Medium');
    await expect(page.getByText('Coin Change')).toBeVisible();
    await expect(page.getByText('Two Sum')).toHaveCount(0);

    // Reset filters
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByText('Two Sum')).toBeVisible();

    // Filter by Solved status
    await page.getByLabel('Filter bookmarks by solved status').selectOption('Solved');
    await expect(page.getByText('Two Sum')).toBeVisible();
    await expect(page.getByText('Coin Change')).toHaveCount(0);

    // Remove bookmark -> transitions to empty filtered/removed state
    await page.getByRole('button', { name: 'Remove bookmark for Two Sum' }).click();
    await expect(page.getByText('Two Sum')).toHaveCount(0);
  });
});
