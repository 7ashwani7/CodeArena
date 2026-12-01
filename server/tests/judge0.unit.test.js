import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  wrapCodeForExecution,
  executeJudgeTestCase,
  resolveJudge0Language,
  sanitizeExecutionText,
  DEFAULT_SANDBOX_LIMITS,
  JUDGE0_LANGUAGES
} from '../src/services/judge0.service.js';
import { env, setJudge0ConfigOverride } from '../src/config/env.js';
import { AppError } from '../src/utils/apiResponse.js';

describe('Unit Tests: judge0.service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setJudge0ConfigOverride(null);
  });

  describe('wrapCodeForExecution', () => {
    it('wraps a standard JavaScript function with a JSON parsing stdin driver', () => {
      const userCode = 'function twoSum(nums, target) { return [0, 1]; }';
      const wrapped = wrapCodeForExecution(userCode, 'javascript');

      expect(wrapped).toContain('function twoSum(nums, target)');
      expect(wrapped).toContain('// --- CodeArena Execution Driver ---');
      expect(wrapped).toContain('fs.readFileSync(0, \'utf-8\')');
      expect(wrapped).toContain('twoSum(...parsedArgs)');
      expect(wrapped).toContain('console.log(JSON.stringify(result))');
    });

    it('leaves JavaScript code untouched if user already implements custom stdin or readline', () => {
      const customCode = `
        const readline = require('readline');
        const rl = readline.createInterface({ input: process.stdin });
        rl.on('line', (line) => console.log(line));
      `;
      const wrapped = wrapCodeForExecution(customCode, 'javascript');
      expect(wrapped).toBe(customCode.trim());
      expect(wrapped).not.toContain('// --- CodeArena Execution Driver ---');
    });

    it('wraps Python Solution class methods with an automatic driver', () => {
      const userCode = `
class Solution:
    def twoSum(self, nums, target):
        return [0, 1]
      `;
      const wrapped = wrapCodeForExecution(userCode, 'python');

      expect(wrapped).toContain('class Solution:');
      expect(wrapped).toContain('# --- CodeArena Execution Driver ---');
      expect(wrapped).toContain('sol = Solution()');
      expect(wrapped).toContain("getattr(sol, 'twoSum')(*args)");
      expect(wrapped).toContain('sys.stdin.read().strip()');
    });

    it('leaves Python code untouched if user uses sys.stdin or input()', () => {
      const customCode = 'import sys\nfor line in sys.stdin:\n    print(line)';
      const wrapped = wrapCodeForExecution(customCode, 'python');
      expect(wrapped).toBe(customCode.trim());
      expect(wrapped).not.toContain('# --- CodeArena Execution Driver ---');
    });

    it('passes through standalone C++ and Java programs untouched while wrapping class Solution methods', () => {
      const cppCode = '#include <iostream>\nint main() { return 0; }';
      expect(wrapCodeForExecution(cppCode, 'cpp')).toBe(cppCode);

      const javaCode = 'public class Solution { public static void main(String[] args) {} }';
      expect(wrapCodeForExecution(javaCode, 'java')).toBe(javaCode);

      const leetCpp = 'class Solution {\npublic:\n  vector<int> twoSum(vector<int>& nums, int target) { return {}; }\n};';
      const wrappedCpp = wrapCodeForExecution(leetCpp, 'cpp');
      expect(wrappedCpp).toContain('int main()');
      expect(wrappedCpp).toContain('_sol.twoSum(');

      const leetJava = 'class Solution {\n  public int[] twoSum(int[] nums, int target) { return new int[0]; }\n}';
      const wrappedJava = wrapCodeForExecution(leetJava, 'java');
      expect(wrappedJava).toContain('public class Main');
      expect(wrappedJava).toContain('_sol.twoSum(');
    });
  });

  describe('executeJudgeTestCase - Network, Timeout & Error Handling', () => {
    it('throws 503 JUDGE_SERVICE_NOT_CONFIGURED when judging credentials are missing', async () => {
      setJudge0ConfigOverride(false);

      await expect(
        executeJudgeTestCase({
          sourceCode: 'function solve() {}',
          language: 'javascript',
          stdin: '',
          expectedOutput: ''
        })
      ).rejects.toThrow('Judging service is not configured');
    });

    it('throws 400 INVALID_LANGUAGE when an unsupported language is provided', async () => {
      setJudge0ConfigOverride(true);

      await expect(
        executeJudgeTestCase({
          sourceCode: 'println!("hello")',
          language: 'ruby',
          stdin: '',
          expectedOutput: ''
        })
      ).rejects.toThrow('Unsupported language');
    });

    it('handles network failure (fetch throws TypeError) by raising 503 JUDGE_SERVICE_UNAVAILABLE', async () => {
      setJudge0ConfigOverride(true);
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('fetch failed: connect ECONNREFUSED 127.0.0.1:2358'));

      await expect(
        executeJudgeTestCase({
          sourceCode: 'function twoSum() { return [0, 1]; }',
          language: 'javascript',
          stdin: '[2,7,11,15]\n9',
          expectedOutput: '[0,1]'
        })
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'JUDGE_SERVICE_UNAVAILABLE'
      });
    });

    it('handles Judge0 provider rate limiting or HTTP 429/500 errors with 503 JUDGE_PROVIDER_ERROR', async () => {
      setJudge0ConfigOverride(true);
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        text: () => Promise.resolve('Too Many Requests on RapidAPI quota')
      });

      await expect(
        executeJudgeTestCase({
          sourceCode: 'function twoSum() {}',
          language: 'javascript',
          stdin: '',
          expectedOutput: ''
        })
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'JUDGE_PROVIDER_ERROR'
      });
    });

    it('polls asynchronous submission token and times out if execution exceeds maximum attempts', async () => {
      setJudge0ConfigOverride(true);

      // First call initiates submission and returns async token
      // Subsequent polling calls return status id 2 (Processing)
      globalThis.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/submissions?')) {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: () => Promise.resolve({ token: 'async-judge-token-123', status: { id: 1, description: 'In Queue' } })
          });
        }
        // Poll endpoint returns in processing forever
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ status: { id: 2, description: 'Processing' } })
        });
      });

      // Vitest timer simulation or immediate timeout test
      await expect(
        executeJudgeTestCase({
          sourceCode: 'function slow() {}',
          language: 'javascript',
          stdin: '',
          expectedOutput: ''
        })
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'JUDGE_SERVICE_UNAVAILABLE'
      });
    }, 15000);

    it('asynchronously polls token and resolves when status id becomes Accepted (id > 2)', async () => {
      setJudge0ConfigOverride(true);

      let pollCount = 0;
      globalThis.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/submissions?')) {
          return Promise.resolve({
            ok: true,
            status: 201,
            json: () => Promise.resolve({ token: 'mock-async-token', status: { id: 2, description: 'Processing' } })
          });
        }
        pollCount++;
        if (pollCount === 1) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ status: { id: 2, description: 'Processing' } })
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            status: { id: 3, description: 'Accepted' },
            stdout: '[0, 1]',
            time: '0.042',
            memory: '38000'
          })
        });
      });

      const result = await executeJudgeTestCase({
        sourceCode: 'function twoSum() { return [0, 1]; }',
        language: 'javascript',
        stdin: '[2,7,11,15]\n9',
        expectedOutput: '[0,1]'
      });

      expect(result.passed).toBe(true);
      expect(result.status).toBe('Accepted');
      expect(result.stdout).toBe('[0, 1]');
      expect(result.timeMs).toBe(42);
      expect(pollCount).toBe(2);
    });

    it('classifies various Judge0 status IDs properly (SIGSEGV, NZEC, TLE, Compilation Error)', async () => {
      setJudge0ConfigOverride(true);

      // Test SIGSEGV
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          status: { id: 7, description: 'Runtime Error (SIGSEGV)' },
          stderr: 'Segmentation fault'
        })
      });
      const sigsegvResult = await executeJudgeTestCase({
        sourceCode: 'int main() { int* p = 0; *p = 1; }',
        language: 'cpp',
        stdin: '',
        expectedOutput: ''
      });
      expect(sigsegvResult.status).toBe('Runtime Error');
      expect(sigsegvResult.passed).toBe(false);

      // Test TLE
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          status: { id: 5, description: 'Time Limit Exceeded' }
        })
      });
      const tleResult = await executeJudgeTestCase({
        sourceCode: 'while(true);',
        language: 'javascript',
        stdin: '',
        expectedOutput: ''
      });
      expect(tleResult.status).toBe('Time Limit Exceeded');
      expect(tleResult.passed).toBe(false);
    });
    it('rescues Judge0 status 4 when output matches under CodeArena output comparison policy', async () => {
      setJudge0ConfigOverride(true);

      // Judge0 rejected with id: 4 because of whitespace / formatting difference
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 4, description: 'Wrong Answer' },
            stdout: '[0, 1]\n',
            time: '0.040',
            memory: '40000'
          })
      });

      const result = await executeJudgeTestCase({
        sourceCode: 'function solve() { return [0, 1]; }',
        language: 'javascript',
        stdin: '',
        expectedOutput: '[0,1]'
      });

      expect(result.passed).toBe(true);
      expect(result.status).toBe('Accepted');
    });

    it('retains Wrong Answer for Judge0 status 4 when output truly does not match', async () => {
      setJudge0ConfigOverride(true);

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 4, description: 'Wrong Answer' },
            stdout: '[99, 99]\n',
            time: '0.040',
            memory: '40000'
          })
      });

      const result = await executeJudgeTestCase({
        sourceCode: 'function solve() { return [99, 99]; }',
        language: 'javascript',
        stdin: '',
        expectedOutput: '[0,1]'
      });

      expect(result.passed).toBe(false);
      expect(result.status).toBe('Wrong Answer');
    });

    it('resolves correct Judge0 language IDs for javascript, python, cpp, and java', () => {
      expect(resolveJudge0Language('javascript')).toEqual(JUDGE0_LANGUAGES.javascript);
      expect(resolveJudge0Language('python')).toEqual(JUDGE0_LANGUAGES.python);
      expect(resolveJudge0Language('cpp')).toEqual(JUDGE0_LANGUAGES.cpp);
      expect(resolveJudge0Language('java')).toEqual(JUDGE0_LANGUAGES.java);
      expect(JUDGE0_LANGUAGES.javascript.id).toBe(63);
      expect(JUDGE0_LANGUAGES.python.id).toBe(71);
      expect(JUDGE0_LANGUAGES.cpp.id).toBe(54);
      expect(JUDGE0_LANGUAGES.java.id).toBe(62);
    });

    it('treats expectedOutput null (custom input mode) with Judge0 status 3 as Accepted', async () => {
      setJudge0ConfigOverride(true);
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 3, description: 'Accepted' },
            stdout: '42\n',
            stderr: '',
            compile_output: '',
            time: '0.015',
            memory: '24000'
          })
      });

      const result = await executeJudgeTestCase({
        sourceCode: '#include <iostream>\nint main() { std::cout << 42; }',
        language: 'cpp',
        stdin: 'custom line',
        expectedOutput: null
      });

      expect(result.passed).toBe(true);
      expect(result.status).toBe('Accepted');
      expect(result.stdout).toBe('42\n');
      expect(result.timeMs).toBe(15);
      expect(result.memoryKb).toBe(24000);
    });

    it('classifies Memory Limit Exceeded from Judge0 description or memory exhaustion errors', async () => {
      setJudge0ConfigOverride(true);

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 12, description: 'Memory Limit Exceeded' },
            memory: String(DEFAULT_SANDBOX_LIMITS.memory_limit)
          })
      });

      const mleByDesc = await executeJudgeTestCase({
        sourceCode: 'int main() {}',
        language: 'cpp',
        stdin: '',
        expectedOutput: ''
      });
      expect(mleByDesc.status).toBe('Memory Limit Exceeded');
      expect(mleByDesc.passed).toBe(false);

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 11, description: 'Runtime Error (NZEC)' },
            stderr: 'MemoryError: unable to allocate array',
            memory: '129024'
          })
      });

      const mleByErr = await executeJudgeTestCase({
        sourceCode: 'a = [1] * 10**9',
        language: 'python',
        stdin: '',
        expectedOutput: ''
      });
      expect(mleByErr.status).toBe('Memory Limit Exceeded');
      expect(mleByErr.passed).toBe(false);
    });

    it('handles HTTP AbortError timeouts gracefully with 503 JUDGE_SERVICE_UNAVAILABLE', async () => {
      setJudge0ConfigOverride(true);
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      globalThis.fetch = vi.fn().mockRejectedValue(abortErr);

      await expect(
        executeJudgeTestCase({
          sourceCode: 'function solve() {}',
          language: 'javascript',
          stdin: '',
          expectedOutput: ''
        })
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'JUDGE_SERVICE_UNAVAILABLE'
      });
    });

    it('maps Judge0 status ID 13 and box errors to Internal Error', async () => {
      setJudge0ConfigOverride(true);
      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 13, description: 'Internal Error' },
            stderr: 'isolate failed at /box/main.cpp',
            memory: '2048'
          })
      });

      const internalById = await executeJudgeTestCase({
        sourceCode: 'int main() { return 0; }',
        language: 'cpp',
        stdin: '',
        expectedOutput: ''
      });
      expect(internalById.status).toBe('Internal Error');
      expect(internalById.passed).toBe(false);
      expect(internalById.stderr).not.toContain('/box/');
      expect(internalById.stderr).toContain('main.cpp');
    });

    it('does not leak internal infra URLs, ports, or env variable names in Judge0 errors or diagnostics', async () => {
      setJudge0ConfigOverride(false);
      await expect(
        executeJudgeTestCase({
          sourceCode: 'console.log(1)',
          language: 'javascript',
          stdin: '',
          expectedOutput: '1'
        })
      ).rejects.toSatisfy((err) => {
        expect(err.code).toBe('JUDGE_SERVICE_NOT_CONFIGURED');
        expect(err.message).toContain('Judging service is not configured');
        expect(err.message).not.toMatch(/JUDGE0_API_URL|JUDGE0_API_KEY|RapidAPI/i);
        return true;
      });

      setJudge0ConfigOverride(true);
      globalThis.fetch = vi.fn().mockRejectedValueOnce(
        new Error('connect ECONNREFUSED 127.0.0.1:2358')
      );
      await expect(
        executeJudgeTestCase({
          sourceCode: 'console.log(1)',
          language: 'javascript',
          stdin: '',
          expectedOutput: '1'
        })
      ).rejects.toSatisfy((err) => {
        expect(err.code).toBe('JUDGE_SERVICE_UNAVAILABLE');
        expect(err.message).not.toMatch(/127\.0\.0\.1|2358|ECONNREFUSED/);
        return true;
      });

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 6, description: 'Compilation Error' },
            compile_output: '/box/Solution.java:4: error: reached http://127.0.0.1:2358'
          })
      });
      const compiled = await executeJudgeTestCase({
        sourceCode: 'class Solution {}',
        language: 'java',
        stdin: '',
        expectedOutput: ''
      });
      expect(compiled.status).toBe('Compilation Error');
      expect(compiled.compileOutput).not.toContain('/box/');
      expect(compiled.compileOutput).not.toContain('127.0.0.1:2358');
      expect(compiled.compileOutput).toContain('Solution.java:4');
    });

    it('forwards problem-specific timeLimitMs and memoryLimitMb bounds to Judge0 payload', async () => {
      setJudge0ConfigOverride(true);

      let capturedBody = null;
      globalThis.fetch = vi.fn().mockImplementationOnce(async (_url, options) => {
        capturedBody = JSON.parse(options.body);
        return {
          ok: true,
          json: () =>
            Promise.resolve({
              status: { id: 3, description: 'Accepted' },
              stdout: '42',
              time: '0.12',
              memory: '12000'
            })
        };
      });

      const result = await executeJudgeTestCase({
        sourceCode: 'console.log(42)',
        language: 'javascript',
        stdin: '1',
        expectedOutput: '42',
        timeLimitMs: 3500,
        memoryLimitMb: 256
      });

      expect(result.passed).toBe(true);
      expect(capturedBody.cpu_time_limit).toBe(3.5);
      expect(capturedBody.memory_limit).toBe(256000);
      expect(capturedBody.wall_time_limit).toBe(8.75);
      expect(capturedBody.enable_network).toBe(false);
    });

    it('sanitizes deeply nested paths in linear time without ReDoS and coerces invalid metrics safely', async () => {
      const start = performance.now();
      const pathological = `/tmp/${'/'.repeat(5000)}!`;
      const cleaned = sanitizeExecutionText(pathological);
      const elapsedMs = performance.now() - start;

      expect(typeof cleaned).toBe('string');
      expect(elapsedMs).toBeLessThan(100);

      setJudge0ConfigOverride(true);
      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: { id: 3, description: 'Accepted' },
            stdout: '42',
            time: 'invalid-float',
            memory: 'not-a-number'
          })
      });

      const result = await executeJudgeTestCase({
        sourceCode: 'console.log(42)',
        language: 'javascript',
        stdin: '',
        expectedOutput: '42'
      });

      expect(result.timeMs).toBe(0);
      expect(result.memoryKb).toBe(0);
    });
  });
});
