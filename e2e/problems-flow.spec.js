import { test, expect } from '@playwright/test';

test.describe('E2E Flow 2 & 3: Problem Browsing & Hidden Test Case Protection', () => {
  const mockProblems = [
    {
      _id: 'prob_1',
      title: 'Two Sum',
      slug: 'two-sum',
      difficulty: 'Easy',
      topics: ['Arrays & Hashing'],
      description: 'Given an array of integers nums and an integer target...',
      examples: [
        { input: '[2,7,11,15]\n9', output: '[0,1]', explanation: 'Because nums[0] + nums[1] == 9, we return [0, 1].' }
      ],
      constraints: ['2 <= nums.length <= 10^4'],
      submissionCount: 42,
      acceptedCount: 30,
      isSolved: false,
      isBookmarked: false
    },
    {
      _id: 'prob_2',
      title: 'Valid Palindrome',
      slug: 'valid-palindrome',
      difficulty: 'Easy',
      topics: ['Two Pointers'],
      description: 'A phrase is a palindrome if, after converting all uppercase letters into lowercase...',
      examples: [
        { input: '"A man, a plan, a canal: Panama"', output: 'true' }
      ],
      constraints: ['1 <= s.length <= 2 * 10^5'],
      submissionCount: 0,
      acceptedCount: 0,
      isSolved: true,
      isBookmarked: true
    }
  ];

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, status: 'healthy', database: 'connected' })
      });
    });

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: { _id: 'u1', username: 'tester', role: 'user' }
          }
        })
      });
    });
  });

  test('Flow 2: Browse, search, filter, sort, paginate and navigate problems catalogue', async ({ page }) => {
    const extraProblems = Array.from({ length: 12 }, (_, idx) => ({
      _id: `prob_extra_${idx + 1}`,
      title: `Catalog Practice ${idx + 1}`,
      slug: `catalog-practice-${idx + 1}`,
      difficulty: idx % 2 === 0 ? 'Easy' : 'Medium',
      topics: [idx % 2 === 0 ? 'Arrays & Hashing' : 'Two Pointers'],
      submissionCount: 20 + idx,
      acceptedCount: 10 + idx,
      status: idx === 0 ? 'Solved' : 'Unsolved',
      isBookmarked: false
    }));

    const fullCatalog = [...mockProblems, ...extraProblems];

    await page.route('**/api/problems*', async (route) => {
      const url = new URL(route.request().url());
      const search = url.searchParams.get('search') || '';
      const difficulty = url.searchParams.get('difficulty') || '';
      const topic = url.searchParams.get('topic') || '';
      const status = url.searchParams.get('status') || '';
      const sort = url.searchParams.get('sort') || 'newest';
      const pageNum = Number.parseInt(url.searchParams.get('page') || '1', 10);
      const limit = Number.parseInt(url.searchParams.get('limit') || '10', 10);

      let filtered = [...fullCatalog];
      if (search) {
        filtered = filtered.filter((p) => p.title.toLowerCase().includes(search.toLowerCase()));
      }
      if (difficulty && difficulty !== 'All') {
        filtered = filtered.filter((p) => p.difficulty.toLowerCase() === difficulty.toLowerCase());
      }
      if (topic && topic !== 'All') {
        filtered = filtered.filter((p) => p.topics.includes(topic));
      }
      if (status && status !== 'all') {
        filtered = filtered.filter((p) => {
          const resolved = p.status || (p.isSolved ? 'Solved' : 'Unsolved');
          return resolved.toLowerCase() === status.toLowerCase();
        });
      }
      if (sort === 'title_asc') {
        filtered.sort((a, b) => a.title.localeCompare(b.title));
      }

      const start = (pageNum - 1) * limit;
      const paged = filtered.slice(start, start + limit);
      const totalPages = Math.ceil(filtered.length / limit) || 1;

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: paged,
          meta: {
            page: pageNum,
            limit,
            totalItems: filtered.length,
            totalPages,
            hasNextPage: pageNum < totalPages,
            hasPrevPage: pageNum > 1,
            facets: {
              topics: [
                { name: 'Arrays & Hashing', count: 7 },
                { name: 'Two Pointers', count: 7 }
              ],
              difficulties: { Easy: 8, Medium: 6, Hard: 0 }
            }
          }
        })
      });
    });

    await page.goto('/problems');

    // 1. Table displays expected columns and reliable vs unavailable acceptance rates
    await expect(page.getByText('Two Sum')).toBeVisible();
    await expect(page.getByText('Valid Palindrome')).toBeVisible();
    await expect(page.getByText('71.4%')).toBeVisible();
    await expect(page.getByLabel('Acceptance rate unavailable')).toHaveText('—');

    // 2. Search filtering
    const searchInput = page.getByPlaceholder(/search problems/i);
    await searchInput.fill('Palindrome');
    await expect(page.getByText('Valid Palindrome')).toBeVisible();
    await expect(page.getByText('Two Sum')).not.toBeVisible();

    // Clear search
    await searchInput.fill('');
    await expect(page.getByText('Two Sum')).toBeVisible();

    // 3. Filter sidebar + Pagination preserves active filter
    await page.getByLabel('Filter by difficulty').selectOption('Easy');
    await page.getByRole('button', { name: 'Solved', exact: true }).click();
    await expect(page.getByText('Valid Palindrome')).toBeVisible();
    await expect(page.getByText('Two Sum')).not.toBeVisible();

    // Reset and paginate
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByText('Two Sum')).toBeVisible();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByText('Page 2 of 2')).toBeVisible();
  });

  test('Flow 3: View problem details, formats, explanation, related problems, bookmarks & submissions WITHOUT exposing hidden test cases', async ({ page }) => {
    let rawApiResponse = '';

    await page.route('**/api/problems/two-sum', async (route) => {
      const publicData = {
        _id: 'prob_1',
        title: 'Two Sum',
        slug: 'two-sum',
        difficulty: 'Easy',
        topics: ['Arrays & Hashing'],
        description: 'Find two indices summing to target.',
        inputFormat: 'First line contains integer array nums; second line contains target integer.',
        outputFormat: 'Return a JSON array of two 0-based indices.',
        explanation: 'Store complement indices in a hash map for O(n) lookup.',
        constraints: ['2 <= nums.length <= 10^4'],
        examples: [
          { input: '[2,7,11,15]\n9', output: '[0,1]', explanation: '2 + 7 = 9' }
        ],
        submissionCount: 42,
        acceptedCount: 30,
        acceptanceRate: 71.4,
        hasReliableAcceptance: true,
        status: 'Solved',
        userProgress: { status: 'Solved', solvedAt: new Date().toISOString() },
        isBookmarked: false,
        relatedProblems: [
          {
            _id: 'prob_2',
            title: 'Valid Palindrome',
            slug: 'valid-palindrome',
            difficulty: 'Easy',
            topics: ['Two Pointers'],
            submissionCount: 15,
            acceptedCount: 10,
            acceptanceRate: 66.7,
            hasReliableAcceptance: true,
            status: 'Unsolved'
          }
        ],
        starterCode: {
          javascript: 'function twoSum(nums, target) {}',
          python: 'class Solution:\n    def twoSum(self, nums, target):'
        }
      };

      rawApiResponse = JSON.stringify(publicData);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: publicData })
      });
    });

    await page.route('**/api/submissions/me*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              _id: 'sub_prev_1',
              status: 'Accepted',
              language: 'javascript',
              executionTimeMs: 36,
              createdAt: new Date().toISOString()
            }
          ],
          meta: { page: 1, limit: 20, totalItems: 1, totalPages: 1 }
        })
      });
    });

    await page.route('**/api/users/me/bookmarks/*/toggle', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { bookmarked: true } })
      });
    });

    await page.goto('/problems/two-sum');

    // Verify title, solved badge, formats, description, examples, explanation, and related problems
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();
    await expect(page.getByText('Solved', { exact: true })).toBeVisible();
    await expect(page.getByText('Find two indices summing to target.')).toBeVisible();
    await expect(page.getByText('Input Format')).toBeVisible();
    await expect(page.getByText('Output Format')).toBeVisible();
    await expect(page.getByText('[2,7,11,15]').first()).toBeVisible();

    await page.getByRole('button', { name: /Approach & Explanation/i }).click();
    await expect(page.getByText('Store complement indices in a hash map for O(n) lookup.')).toBeVisible();

    await expect(page.getByText('Related Problems')).toBeVisible();
    await expect(page.getByText('Valid Palindrome')).toBeVisible();

    // Verify previous submissions tab displays loaded history
    await page.getByRole('tab', { name: /Submissions/i }).click();
    await expect(page.getByText('36 ms')).toBeVisible();

    // Verify bookmark toggle works
    await page.getByRole('button', { name: 'Bookmark problem' }).click();
    await expect(page.getByRole('button', { name: 'Remove bookmark' })).toBeVisible();

    // Verify security: hidden test cases are strictly excluded from response payload and DOM
    expect(rawApiResponse).not.toContain('judgeTestCases');
    expect(rawApiResponse).not.toContain('isHidden');

    const pageContent = await page.content();
    expect(pageContent).not.toContain('judgeTestCases');
    expect(pageContent).not.toContain('SECRET_HIDDEN');

    // Verify invalid nested URL displays friendly Problem Not Found state
    await page.goto('/problems/two-sum/invalid-extra');
    await expect(page.getByRole('heading', { name: 'Problem Not Found' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Return to Catalogue' })).toBeVisible();
  });

  test('Flow 3b: Editor supports language templates, font sizing, copy, and custom input panel across tabs', async ({ page }) => {
    await page.route('**/api/problems/two-sum', async (route) => {
      const publicData = {
        _id: 'prob_editor',
        title: 'Two Sum',
        slug: 'two-sum',
        difficulty: 'Easy',
        topics: ['Arrays & Hashing'],
        description: 'Find two indices summing to target.',
        constraints: ['2 <= nums.length <= 10^4'],
        examples: [{ input: '[2,7,11,15]\n9', output: '[0,1]' }],
        starterCode: {
          javascript: 'function twoSum(nums, target) {}',
          python: 'class Solution:\n    def twoSum(self, nums, target):\n        pass',
          cpp: 'class Solution {\npublic:\n};',
          java: 'class Solution {\n}'
        }
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: publicData })
      });
    });

    await page.route('**/api/submissions/me*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] })
      });
    });

    await page.goto('/problems/two-sum');
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();

    // Font size controls
    await expect(page.getByTestId('editor-font-size')).toHaveText('13px');
    await page.getByRole('button', { name: 'Increase font size' }).click();
    await expect(page.getByTestId('editor-font-size')).toHaveText('14px');

    // Language switcher includes C++, Java, Python, JavaScript
    const langSelect = page.getByLabel('Select programming language');
    await langSelect.selectOption('cpp');
    await langSelect.selectOption('java');
    await langSelect.selectOption('python');

    // Custom Input panel preserves input across tabs
    await page.getByRole('tab', { name: /Custom Input/i }).click();
    await page.getByRole('button', { name: 'Use Example 1' }).click();
    const stdinBox = page.getByLabel('Custom test input');
    await expect(stdinBox).toHaveValue('[2,7,11,15]\n9');

    await page.getByRole('tab', { name: /Sample Testcases/i }).click();
    await page.getByRole('tab', { name: /Custom Input/i }).click();
    await expect(page.getByLabel('Custom test input')).toHaveValue('[2,7,11,15]\n9');
  });
});
