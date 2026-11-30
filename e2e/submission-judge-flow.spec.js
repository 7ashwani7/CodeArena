import { test, expect } from '@playwright/test';

test.describe('E2E Flow 4 & 8: Workspace Submission, Judging & Timeout/Failure Handling', () => {
  const mockProblem = {
    _id: 'prob_123',
    title: 'Two Sum',
    slug: 'two-sum',
    difficulty: 'Easy',
    topics: ['Arrays & Hashing'],
    description: 'Find two indices summing to target.',
    constraints: ['2 <= nums.length <= 10^4'],
    examples: [
      { input: '[2,7,11,15]\n9', output: '[0,1]', explanation: '2 + 7 = 9' }
    ],
    starterCode: {
      javascript: 'function twoSum(nums, target) { return [0, 1]; }'
    }
  };

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, status: 'healthy', database: 'connected' })
      });
    });

    // Authenticated user
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: { _id: 'u_alice', username: 'alice', role: 'user' }
          }
        })
      });
    });

    await page.route('**/api/problems/two-sum', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: mockProblem })
      });
    });

    await page.route('**/api/submissions/me*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] })
      });
    });
  });

  test('Flow 4: Submit code and receive Accepted verdict', async ({ page }) => {
    await page.route('**/api/submissions', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            _id: 'sub_acc_1',
            status: 'Accepted',
            language: 'javascript',
            executionTimeMs: 45,
            memoryUsageKb: 39000,
            testCaseCounts: { passed: 4, total: 4 },
            safeErrorDetails: null,
            createdAt: new Date().toISOString()
          }
        })
      });
    });

    await page.goto('/problems/two-sum');

    // Verify workspace loaded
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();

    // Click Submit button
    const submitBtn = page.getByRole('button', { name: 'Submit', exact: true });
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // Verify Accepted verdict displayed in drawer
    await expect(page.getByText('Submission Result (Accepted)')).toBeVisible();
    await expect(page.getByText(/4 \/ 4 test cases passed/i)).toBeVisible();
    await expect(page.getByText('45 ms')).toBeVisible();
  });

  test('Flow 8: Handle Judge0 network failure and timeouts gracefully', async ({ page }) => {
    // Mock network failure / 503 service unavailable
    await page.route('**/api/submissions', async (route) => {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: {
            code: 'JUDGE_SERVICE_UNAVAILABLE',
            message: 'Judging service temporarily unavailable: Judge0 execution polling timed out'
          }
        })
      });
    });

    await page.goto('/problems/two-sum');

    // Click Submit
    const submitBtn = page.getByRole('button', { name: 'Submit', exact: true });
    await submitBtn.click();

    // Verify error toast/message is displayed to user and UI remains interactive
    await expect(page.getByText(/judging service temporarily unavailable|polling timed out/i)).toBeVisible();
    await expect(submitBtn).toBeEnabled();
  });

  test('Flow 4b: Execute custom input across all 4 languages via POST /api/submissions/run', async ({ page }) => {
    const capturedPayloads = [];

    await page.route('**/api/submissions/run', async (route) => {
      const payload = JSON.parse(route.request().postData() || '{}');
      capturedPayloads.push(payload);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            status: 'Accepted',
            stdout: `out:${payload.language}:${payload.customInput}`,
            stderr: '',
            compileOutput: null,
            executionTimeMs: 28,
            memoryUsageKb: 28000,
            isCustomRun: true,
            testCases: [
              {
                testCaseIndex: 1,
                input: payload.customInput,
                expectedOutput: null,
                actualOutput: `out:${payload.language}:${payload.customInput}`,
                status: 'Accepted',
                passed: true,
                timeMs: 28
              }
            ]
          }
        })
      });
    });

    await page.goto('/problems/two-sum');
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();

    await page.getByRole('tab', { name: /Custom Input/i }).click();
    await page.getByLabel('Custom test input').fill('7 11');

    const langSelect = page.getByLabel('Select programming language');
    for (const lang of ['javascript', 'python', 'cpp', 'java']) {
      await langSelect.selectOption(lang);
      await page.getByRole('button', { name: /Run Code/i }).click();
      await expect(page.getByText(`out:${lang}:7 11`)).toBeVisible();
    }

    expect(capturedPayloads.map((p) => p.language)).toEqual(['javascript', 'python', 'cpp', 'java']);
    expect(capturedPayloads.every((p) => p.customInput === '7 11')).toBe(true);
  });

  test('Flow 5: Displays Internal Error verdict without trusting client fields and refreshes submission history', async ({
    page
  }) => {
    let submissionFetchCount = 0;

    await page.route('**/api/submissions/me*', async (route) => {
      submissionFetchCount += 1;
      const items =
        submissionFetchCount > 1
          ? [
              {
                _id: 'sub_internal_e2e',
                verdict: 'Internal Error',
                status: 'Internal Error',
                passedTestCases: 2,
                totalTestCases: 4,
                language: 'javascript',
                executionTimeMs: 18,
                submittedAt: new Date().toISOString()
              }
            ]
          : [];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: items, meta: { totalItems: items.length } })
      });
    });

    await page.route('**/api/submissions', async (route) => {
      if (route.request().method() === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        expect(body.verdict).toBeUndefined();
        expect(body.status).toBeUndefined();
        expect(body.passedTestCases).toBeUndefined();
        expect(body.userId).toBeUndefined();

        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              id: 'sub_internal_e2e',
              problemId: 'prob_2sum',
              language: 'javascript',
              verdict: 'Internal Error',
              status: 'Internal Error',
              passedTestCases: 2,
              totalTestCases: 4,
              testCaseCounts: { passed: 2, total: 4 },
              executionTimeMs: 18,
              memoryUsageKb: 16384,
              safeErrorDetails:
                'An unexpected judging error occurred while evaluating your submission. Please try again.'
            }
          })
        });
      } else {
        await route.continue();
      }
    });

    await page.goto('/problems/two-sum');
    await expect(page.getByRole('heading', { name: 'Two Sum' })).toBeVisible();

    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByText('Internal Error').first()).toBeVisible();
    await expect(page.getByText(/2 \/ 4 test cases passed/i)).toBeVisible();

    await page.getByRole('tab', { name: /Submissions/i }).click();
    await expect(page.getByText('2/4', { exact: true })).toBeVisible();
  });
});
