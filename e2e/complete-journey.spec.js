import { test, expect } from '@playwright/test';

const SEEDED_PROBLEM = {
  _id: 'prob_two_sum',
  title: 'Two Sum',
  slug: 'two-sum',
  difficulty: 'Easy',
  topics: ['Arrays & Hashing'],
  description: 'Return indices of the two numbers such that they add up to target.',
  inputFormat: 'First line contains array nums; second line contains target.',
  outputFormat: 'Return indices [i, j].',
  constraints: ['2 <= nums.length <= 10^4'],
  examples: [
    { input: '[2,7,11,15]\n9', output: '[0,1]', explanation: 'nums[0] + nums[1] == 9' }
  ],
  starterCode: {
    javascript: 'function twoSum(nums, target) {\n  return [];\n}',
    python: 'class Solution:\n    def twoSum(self, nums, target):\n        return []'
  },
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  publicationStatus: 'published',
  acceptanceRate: 52.4,
  submissionCount: 10,
  acceptedCount: 6,
  hasReliableAcceptance: true
};

/**
 * Sets up a stateful client-facing backend mock so browser navigation, reloads, progress,
 * bookmarks, auth, and code execution behave coherently across a complete multi-page session.
 */
async function setupStatefulSessionRoutes(page) {
  let currentUser = null;
  let totalSolved = 0;
  let totalSubmissions = 0;
  let acceptedSubmissions = 0;
  let recentSubmissions = [];
  let bookmarkedIds = new Set();

  await page.route('**/api/health', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, status: 'healthy', database: 'connected' })
    });
  });

  await page.route('**/api/auth/register', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    currentUser = {
      _id: 'usr_e2e_journey',
      username: body.username || 'journey_user',
      name: body.name || 'Journey User',
      email: body.email || 'journey@codearena.dev',
      role: 'user',
      bio: 'Practicing algorithms end-to-end.',
      targetRole: 'Full-Stack Engineer',
      createdAt: '2026-11-30T10:00:00.000Z'
    };
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { user: currentUser, csrfToken: 'csrf_e2e_1' } })
    });
  });

  await page.route('**/api/auth/login', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    currentUser = {
      _id: 'usr_e2e_journey',
      username: 'journey_user',
      name: 'Journey User',
      email: body.email || 'journey@codearena.dev',
      role: 'user',
      bio: 'Practicing algorithms end-to-end.',
      targetRole: 'Full-Stack Engineer',
      createdAt: '2026-11-30T10:00:00.000Z'
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { user: currentUser, csrfToken: 'csrf_e2e_2' } })
    });
  });

  await page.route('**/api/auth/logout', async (route) => {
    currentUser = null;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: null })
    });
  });

  await page.route('**/api/auth/me', async (route) => {
    if (!currentUser) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } })
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { user: currentUser } })
    });
  });

  await page.route('**/api/problems*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [
          {
            ...SEEDED_PROBLEM,
            status: totalSolved > 0 ? 'Solved' : 'Unsolved',
            isBookmarked: bookmarkedIds.has(SEEDED_PROBLEM._id)
          }
        ],
        meta: {
          page: 1,
          limit: 10,
          totalItems: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
          facets: {
            topics: [{ name: 'Arrays & Hashing', count: 1 }],
            difficulties: { Easy: 1, Medium: 0, Hard: 0 }
          }
        }
      })
    });
  });

  await page.route('**/api/problems/two-sum*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          ...SEEDED_PROBLEM,
          status: totalSolved > 0 ? 'Solved' : 'Unsolved',
          isBookmarked: bookmarkedIds.has(SEEDED_PROBLEM._id),
          relatedProblems: []
        }
      })
    });
  });

  await page.route('**/api/users/me/bookmarks*', async (route) => {
    const items = bookmarkedIds.has(SEEDED_PROBLEM._id)
      ? [
          {
            bookmarkId: 'bm_1',
            bookmarkedAt: '2026-11-30T12:00:00.000Z',
            problem: {
              ...SEEDED_PROBLEM,
              status: totalSolved > 0 ? 'Solved' : 'Unsolved',
              isBookmarked: true
            }
          }
        ]
      : [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: items,
        meta: {
          page: 1,
          limit: 10,
          totalItems: items.length,
          totalPages: 1,
          facets: {
            topics: items.length ? [{ topic: 'Arrays & Hashing', count: 1 }] : [],
            difficulties: { Easy: items.length, Medium: 0, Hard: 0 },
            statuses: { Solved: totalSolved > 0 ? items.length : 0, Attempted: 0, Unsolved: totalSolved > 0 ? 0 : items.length },
            totalSaved: items.length
          }
        }
      })
    });
  });

  await page.route('**/api/users/me/bookmarks/**', async (route) => {
    if (!currentUser) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } })
      });
      return;
    }
    const urlPath = new URL(route.request().url()).pathname;
    const match = urlPath.match(/\/bookmarks\/([^/]+?)(?:\/toggle)?$/);
    const pid = match ? match[1] : SEEDED_PROBLEM._id;

    if (route.request().method() === 'DELETE') {
      bookmarkedIds.delete(pid);
    } else if (urlPath.endsWith('/toggle') || route.request().method() === 'POST') {
      if (bookmarkedIds.has(pid)) {
        bookmarkedIds.delete(pid);
      } else {
        bookmarkedIds.add(pid);
      }
    }
    const isBookmarked = bookmarkedIds.has(pid);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { problemId: pid, bookmarked: isBookmarked } })
    });
  });

  await page.route('**/api/users/me/progress*', async (route) => {
    const rate = totalSubmissions > 0 ? Number(((acceptedSubmissions / totalSubmissions) * 100).toFixed(1)) : 0;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          overview: {
            totalSolved,
            totalProblems: 18,
            solvedPercentage: Number(((totalSolved / 18) * 100).toFixed(1)),
            difficultyStats: {
              easy: { solved: totalSolved, total: 6 },
              medium: { solved: 0, total: 8 },
              hard: { solved: 0, total: 4 }
            },
            submissions: { total: totalSubmissions, accepted: acceptedSubmissions, acceptanceRate: rate },
            bookmarkedCount: bookmarkedIds.size
          },
          topicProgress: [{ topic: 'Arrays & Hashing', solved: totalSolved, total: 5, percentage: totalSolved * 20 }],
          activity: totalSubmissions > 0 ? [{ date: '2026-11-30', count: totalSubmissions }] : [],
          recentSubmissions,
          recentAcceptedSubmissions: recentSubmissions.filter((s) => s.verdict === 'Accepted'),
          continueSolving: { attempted: [], recommended: [SEEDED_PROBLEM] },
          bookmarkedProblems: []
        }
      })
    });
  });

  await page.route('**/api/submissions/me*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: recentSubmissions, meta: { totalItems: recentSubmissions.length } })
    });
  });

  await page.route('**/api/submissions/run', async (route) => {
    const payload = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          status: 'Accepted',
          stdout: '[0,1]',
          stderr: '',
          compileOutput: null,
          executionTimeMs: 24,
          memoryUsageKb: 20480,
          isCustomRun: Boolean(payload.customInput),
          testCases: [
            {
              testCaseIndex: 1,
              input: payload.customInput || '[2,7,11,15]\n9',
              expectedOutput: payload.customInput ? null : '[0,1]',
              actualOutput: '[0,1]',
              status: 'Accepted',
              passed: true,
              timeMs: 24,
              memoryKb: 20480
            }
          ]
        }
      })
    });
  });

  await page.route('**/api/submissions', async (route) => {
    const payload = JSON.parse(route.request().postData() || '{}');
    totalSubmissions += 1;

    let verdict = 'Accepted';
    let passed = 4;
    let safeErrorDetails = null;
    if (payload.sourceCode.includes('COMPILE_FAIL')) {
      verdict = 'Compilation Error';
      passed = 0;
      safeErrorDetails = 'SyntaxError: Unexpected token ; at line 1';
    } else if (payload.sourceCode.includes('WRONG_ANS')) {
      verdict = 'Wrong Answer';
      passed = 1;
      safeErrorDetails = 'Failed on hidden test case #2';
    } else if (payload.sourceCode.includes('RUNTIME_ERR')) {
      verdict = 'Runtime Error';
      passed = 0;
      safeErrorDetails = 'TypeError: Cannot read properties of undefined';
    } else {
      acceptedSubmissions += 1;
      totalSolved = 1;
    }

    const record = {
      id: `sub_${totalSubmissions}`,
      _id: `sub_${totalSubmissions}`,
      problemId: SEEDED_PROBLEM,
      language: payload.language,
      status: verdict,
      verdict,
      passedTestCases: passed,
      totalTestCases: 4,
      testCaseCounts: { passed, total: 4 },
      executionTimeMs: 36,
      memoryUsageKb: 32768,
      safeErrorDetails,
      submittedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
    recentSubmissions = [record, ...recentSubmissions];

    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: record })
    });
  });
}

test.describe('Phase 16 Complete End-to-End Browser Journeys', () => {
  test('10-step complete user journey: register -> login -> problem -> write code -> custom input -> submit Accepted -> progress -> bookmark -> logout -> unauthorized', async ({
    page
  }) => {
    await setupStatefulSessionRoutes(page);

    // 1. Register a new user
    await page.goto('/register');
    await page.getByLabel('Full Name').fill('Journey User');
    await page.getByLabel('Username').fill('journey_user');
    await page.getByLabel('Email Address').fill('journey@codearena.dev');
    await page.getByLabel('Password', { exact: true }).fill('JourneyPassword123!');
    await page.getByLabel('Confirm Password').fill('JourneyPassword123!');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Account/i }).click();

    await page.waitForURL('**/dashboard');
    await expect(page.getByRole('heading', { name: /Developer Dashboard/i })).toBeVisible();

    // Sign out then Step 2: Log in explicitly
    await page.getByRole('button', { name: /Sign out/i }).click();
    await page.goto('/login');
    await page.getByLabel(/Email or Username/i).fill('journey@codearena.dev');
    await page.getByLabel(/Password/i).fill('JourneyPassword123!');
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await page.waitForURL('**/dashboard');

    // 3. Open Problem Catalogue and navigate to a coding problem
    await page.goto('/problems');
    await expect(page.getByText('Two Sum')).toBeVisible();
    await page.getByText('Two Sum').click();
    await page.waitForURL('**/problems/two-sum');
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();

    // 4. Write code (supports Monaco Editor if CDN loads OR built-in fallback editor offline)
    const fallbackTextarea = page.getByLabel('Fallback code editor');
    const monacoLines = page.locator('.monaco-editor .view-lines');
    await Promise.race([
      fallbackTextarea.waitFor({ state: 'visible', timeout: 12000 }).catch(() => {}),
      monacoLines.waitFor({ state: 'visible', timeout: 12000 }).catch(() => {})
    ]);
    if (await fallbackTextarea.isVisible()) {
      await fallbackTextarea.fill('function twoSum(nums, target) { return [0, 1]; }');
    } else if (await monacoLines.isVisible()) {
      await monacoLines.click();
      await page.keyboard.type('\n// user edited solution');
    }

    // 5. Run custom input
    await page.getByRole('tab', { name: /Custom Input/i }).click();
    await page.getByLabel('Custom test input').fill('[2,7]\n9');
    await page.getByRole('button', { name: /Run Code/i }).click();
    await expect(page.getByText('Run Result (Accepted)')).toBeVisible();
    await expect(page.getByText('[0,1]').first()).toBeVisible();

    // 6 & 7. Submit code and receive Accepted verdict
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByText('Submission Result (Accepted)')).toBeVisible();
    await expect(page.getByText(/4 \/ 4 test cases passed/i)).toBeVisible();

    // 9a. Bookmark problem from problem detail page and wait for active toggle state
    const bookmarkBtn = page.getByRole('button', { name: 'Bookmark problem', exact: true }).first();
    await bookmarkBtn.click();
    await expect(page.getByRole('button', { name: 'Remove bookmark', exact: true }).first()).toBeVisible();

    // 8. Verify progress update on Dashboard
    await page.goto('/dashboard');
    await expect(page.getByText('Recent Submissions')).toBeVisible();
    await expect(page.getByText('Two Sum').first()).toBeVisible();
    await expect(page.getByText('1 / 18')).toBeVisible();

    // 9b. Verify bookmark saved cleanly on Bookmarks page
    await page.goto('/bookmarks');
    await expect(page.getByText('Two Sum')).toBeVisible();

    // Regular user denied access on /admin -> 403
    await page.goto('/admin');
    await expect(page.getByText(/403 — Access Denied/i)).toBeVisible();

    // 10. Log out and verify unauthenticated route guard blocks private pages
    await page.getByRole('button', { name: /Sign out/i }).click();
    await page.goto('/dashboard');
    await expect(page.getByText(/Authentication Required/i)).toBeVisible();
  });

  test('displays Compilation Error, Wrong Answer, and Runtime Error verdicts accurately in Workspace UI', async ({
    page
  }) => {
    await setupStatefulSessionRoutes(page);

    // Sign in quickly
    await page.goto('/login');
    await page.getByLabel(/Email or Username/i).fill('journey@codearena.dev');
    await page.getByLabel(/Password/i).fill('JourneyPassword123!');
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await page.waitForURL('**/dashboard');

    await page.goto('/problems/two-sum');
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();

    // Intercept submission requests directly so each error verdict can be triggered deterministically
    let forcedVerdict = 'Compilation Error';
    await page.route('**/api/submissions', async (route) => {
      const verdictDetails = {
        'Compilation Error': {
          verdict: 'Compilation Error',
          passed: 0,
          details: 'SyntaxError: Unexpected token ; at line 1'
        },
        'Wrong Answer': {
          verdict: 'Wrong Answer',
          passed: 1,
          details: 'Failed on hidden test case #2'
        },
        'Runtime Error': {
          verdict: 'Runtime Error',
          passed: 0,
          details: 'TypeError: Cannot read properties of undefined'
        }
      }[forcedVerdict];

      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: `sub_${forcedVerdict}`,
            problemId: SEEDED_PROBLEM._id,
            language: 'javascript',
            status: verdictDetails.verdict,
            verdict: verdictDetails.verdict,
            passedTestCases: verdictDetails.passed,
            totalTestCases: 4,
            testCaseCounts: { passed: verdictDetails.passed, total: 4 },
            executionTimeMs: 12,
            memoryUsageKb: 16384,
            safeErrorDetails: verdictDetails.details,
            submittedAt: new Date().toISOString()
          }
        })
      });
    });

    const submitBtn = page.getByRole('button', { name: 'Submit', exact: true });

    // Compilation Error
    forcedVerdict = 'Compilation Error';
    await submitBtn.click();
    await expect(page.getByText('Submission Result (Compilation Error)')).toBeVisible();
    await expect(page.getByText(/SyntaxError: Unexpected token ;/i)).toBeVisible();

    // Wrong Answer
    forcedVerdict = 'Wrong Answer';
    await submitBtn.click();
    await expect(page.getByText('Submission Result (Wrong Answer)')).toBeVisible();
    await expect(page.getByText(/1 \/ 4 test cases passed/i)).toBeVisible();
    await expect(page.getByText(/Failed on hidden test case #2/i)).toBeVisible();

    // Runtime Error
    forcedVerdict = 'Runtime Error';
    await submitBtn.click();
    await expect(page.getByText('Submission Result (Runtime Error)')).toBeVisible();
    await expect(page.getByText(/TypeError: Cannot read properties of undefined/i)).toBeVisible();
  });
});
