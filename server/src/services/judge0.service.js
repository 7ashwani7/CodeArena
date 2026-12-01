import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';
import { logger } from '../utils/logger.js';
import { compareOutputs } from '../utils/outputComparator.js';
import { wrapCodeForExecution } from '../utils/codeDriver.js';

export { wrapCodeForExecution };

export const JUDGE0_LANGUAGES = Object.freeze({
  javascript: { id: 63, name: 'JavaScript (Node.js 12.14.0)' },
  python: { id: 71, name: 'Python (3.8.1)' },
  cpp: { id: 54, name: 'C++ (GCC 9.2.0)' },
  java: { id: 62, name: 'Java (OpenJDK 13.0.1)' }
});

export const DEFAULT_SANDBOX_LIMITS = Object.freeze({
  cpu_time_limit: 2.0, // seconds
  memory_limit: 128000, // 128 MB in KB
  wall_time_limit: 5.0 // seconds
});

const DEFAULT_HTTP_TIMEOUT_MS = 10000;

/**
 * Resolves the Judge0 language entry for a supported CodeArena language identifier.
 */
export function resolveJudge0Language(language) {
  const normalized = typeof language === 'string' ? language.trim().toLowerCase() : '';
  return JUDGE0_LANGUAGES[normalized] || null;
}

/**
 * Performs an HTTP fetch bounded by an AbortController timeout to prevent hung upstream calls.
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_HTTP_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Judge0 request timed out after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutHandle);
  }
}

function encodeBase64(str) {
  return Buffer.from(str, 'utf-8').toString('base64');
}

export function decodeJudge0Text(val, isBase64) {
  if (!val) return '';
  if (!isBase64) return val;
  try {
    return Buffer.from(val, 'base64').toString('utf-8');
  } catch {
    return val;
  }
}

/**
 * Poll Judge0 submission token until completion or timeout
 */
async function pollSubmissionResult(token, headers, baseUrl, useBase64 = false) {
  const maxAttempts = 12;
  const pollIntervalMs = 400;
  const b64Param = useBase64 ? 'true' : 'false';

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));

    const pollRes = await fetchWithTimeout(`${baseUrl}/submissions/${token}?base64_encoded=${b64Param}`, {
      method: 'GET',
      headers
    });

    if (!pollRes.ok) {
      throw new Error(`Judge0 poll failed with HTTP status ${pollRes.status}`);
    }

    const data = await pollRes.json();
    // Status ID: 1 = In Queue, 2 = Processing
    if (data.status && data.status.id > 2) {
      return data;
    }
  }

  throw new Error('Judge0 execution polling timed out');
}

/**
 * Strips internal sandbox filesystem paths, URLs, hostnames, and config env names
 * from compiler/runtime diagnostics before exposing messages to clients.
 *
 * @param {string} text
 * @returns {string}
 */
export function sanitizeExecutionText(text) {
  if (!text) return '';
  return String(text)
    .replace(/https?:\/\/[^\s'"]+/gi, '[redacted-url]')
    .replace(
      /\b(?:127\.0\.0\.1|localhost|0\.0\.0\.0|10\.\d+\.\d+\.\d+|172\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(?::\d+)?\b/gi,
      '[redacted-host]'
    )
    .replace(/\bJUDGE0_[A-Z0-9_]+\b/g, 'JUDGING_CONFIG')
    .replace(
      /\/(?:box|tmp|sandbox|var\/tmp|isolate|usr\/local\/(?:judge0|isolate)|app)(?:\/[^\s:'"/]+)*\/([A-Za-z0-9_.-]+)/g,
      '$1'
    )
    .replace(/\/(?:box|sandbox|isolate)\//g, '')
    .trim();
}

/**
 * Executes a single test case through the configured Judge0 sandboxed environment.
 *
 * @param {object} params
 * @param {string} params.sourceCode
 * @param {'javascript' | 'python' | 'cpp' | 'java'} params.language
 * @param {string} params.stdin
 * @param {string} params.expectedOutput
 * @param {number} [params.timeLimitMs]
 * @param {number} [params.memoryLimitMb]
 * @returns {Promise<{
 *   passed: boolean,
 *   status: string,
 *   stdout: string,
 *   stderr: string,
 *   compileOutput: string,
 *   timeMs: number,
 *   memoryKb: number
 * }>}
 */
export async function executeJudgeTestCase({
  sourceCode,
  language,
  stdin,
  expectedOutput,
  timeLimitMs,
  memoryLimitMb
}) {
  // Guard: strictly enforce judging service configuration check without leaking infra env names
  if (!env.isJudge0Configured()) {
    throw new AppError(
      'Judging service is not configured. Please contact an administrator to enable code execution.',
      503,
      'JUDGE_SERVICE_NOT_CONFIGURED'
    );
  }

  const langConfig = resolveJudge0Language(language);
  if (!langConfig) {
    throw new AppError(
      `Unsupported language: ${language}. Supported languages: ${Object.keys(JUDGE0_LANGUAGES).join(', ')}`,
      400,
      'INVALID_LANGUAGE'
    );
  }

  const wrappedCode = wrapCodeForExecution(sourceCode, language);
  const baseUrl = (env.JUDGE0_API_URL || '').replace(/\/+$/, '');

  const cpuTimeLimitSec = Number.isFinite(Number(timeLimitMs)) && Number(timeLimitMs) > 0
    ? Number(Math.max(0.25, Math.min(15, Number(timeLimitMs) / 1000)).toFixed(2))
    : DEFAULT_SANDBOX_LIMITS.cpu_time_limit;
  const memoryLimitKb = Number.isFinite(Number(memoryLimitMb)) && Number(memoryLimitMb) > 0
    ? Math.max(16000, Math.min(512000, Math.round(Number(memoryLimitMb) * 1000)))
    : DEFAULT_SANDBOX_LIMITS.memory_limit;
  const wallTimeLimitSec = Math.max(
    DEFAULT_SANDBOX_LIMITS.wall_time_limit,
    Number((cpuTimeLimitSec * 2.5).toFixed(2))
  );

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };

  if (env.JUDGE0_API_KEY) {
    if (env.JUDGE0_API_HOST) {
      headers['X-RapidAPI-Key'] = env.JUDGE0_API_KEY;
      headers['X-RapidAPI-Host'] = env.JUDGE0_API_HOST;
    } else {
      headers['X-Auth-Token'] = env.JUDGE0_API_KEY;
    }
  }

  const useBase64 = !env.isTest;
  const b64Param = useBase64 ? 'true' : 'false';

  const payload = {
    source_code: useBase64 ? encodeBase64(wrappedCode) : wrappedCode,
    language_id: langConfig.id,
    stdin: useBase64 ? encodeBase64(stdin || '') : stdin || '',
    expected_output:
      expectedOutput != null
        ? useBase64
          ? encodeBase64(String(expectedOutput))
          : expectedOutput
        : null,
    cpu_time_limit: cpuTimeLimitSec,
    memory_limit: memoryLimitKb,
    wall_time_limit: wallTimeLimitSec,
    enable_network: false
  };

  const httpTimeoutMs = Math.max(
    DEFAULT_HTTP_TIMEOUT_MS,
    Math.ceil(wallTimeLimitSec * 1000) + 5000
  );

  let judgeData;
  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/submissions?base64_encoded=${b64Param}&wait=true`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      },
      httpTimeoutMs
    );

    if (!response.ok) {
      const errText = await response.text();
      logger.error('Judge0 provider returned error response', {
        status: response.status,
        response: errText
      });
      throw new AppError(
        'Judging service encountered an unexpected upstream error.',
        503,
        'JUDGE_PROVIDER_ERROR'
      );
    }

    judgeData = await response.json();

    // If result was asynchronous / still processing, poll token
    if (judgeData.status && judgeData.status.id <= 2 && judgeData.token) {
      judgeData = await pollSubmissionResult(judgeData.token, headers, baseUrl, useBase64);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.error('Failed to communicate with Judge0 execution sandbox', { error: error.message });
    const isTimeout = /timed out/i.test(error.message || '');
    throw new AppError(
      isTimeout
        ? 'Judging service temporarily unavailable: execution timed out.'
        : 'Judging service temporarily unavailable. Please try again shortly.',
      503,
      'JUDGE_SERVICE_UNAVAILABLE'
    );
  }

  // Parse Judge0 Status Codes
  const statusId = judgeData.status?.id;
  const statusDesc = String(judgeData.status?.description || '');
  const stdout = decodeJudge0Text(judgeData.stdout, useBase64);
  const stderr = sanitizeExecutionText(decodeJudge0Text(judgeData.stderr, useBase64));
  const compileOutput = sanitizeExecutionText(decodeJudge0Text(judgeData.compile_output, useBase64));
  const parsedTimeSec = judgeData.time != null ? Number.parseFloat(judgeData.time) : Number.NaN;
  const parsedMemoryKb = judgeData.memory != null ? Number.parseInt(judgeData.memory, 10) : Number.NaN;
  const timeMs = Number.isFinite(parsedTimeSec) && parsedTimeSec >= 0 ? Math.round(parsedTimeSec * 1000) : 0;
  const memoryKb = Number.isFinite(parsedMemoryKb) && parsedMemoryKb >= 0 ? parsedMemoryKb : 0;

  let finalStatus;
  let passed = false;

  const isInternalError =
    statusId === 13 || statusId == null || /internal\s*error|box\s*error/i.test(statusDesc);
  const isMemoryLimitExceeded =
    /memory\s*limit\s*exceeded/i.test(statusDesc) ||
    (!isInternalError &&
      statusId >= 7 &&
      statusId <= 14 &&
      (memoryKb >= memoryLimitKb ||
        /MemoryError|OutOfMemoryError|std::bad_alloc|heap out of memory/i.test(stderr)));

  if (isMemoryLimitExceeded) {
    finalStatus = 'Memory Limit Exceeded';
    passed = false;
  } else if (isInternalError) {
    finalStatus = 'Internal Error';
    passed = false;
  } else {
    switch (statusId) {
      case 3: // Accepted / Clean execution by Judge0
        if (expectedOutput === null || expectedOutput === undefined) {
          passed = true;
          finalStatus = 'Accepted';
        } else {
          passed = compareOutputs(stdout, expectedOutput);
          finalStatus = passed ? 'Accepted' : 'Wrong Answer';
        }
        break;
      case 4: // Wrong Answer by Judge0 raw byte comparison
        // Double check against defined output comparison policy (handles JSON structures, whitespace, floats, booleans)
        passed = expectedOutput != null ? compareOutputs(stdout, expectedOutput) : false;
        finalStatus = passed ? 'Accepted' : 'Wrong Answer';
        break;
      case 5:
        finalStatus = 'Time Limit Exceeded';
        passed = false;
        break;
      case 6:
        finalStatus = 'Compilation Error';
        passed = false;
        break;
      case 7: // SIGSEGV
      case 8: // SIGXFSZ
      case 9: // SIGFPE
      case 10: // SIGABRT
      case 11: // NZEC
      case 12: // Other Runtime Error
      case 14: // Exec Format Error
      default:
        finalStatus = 'Runtime Error';
        passed = false;
    }
  }

  return {
    passed,
    status: finalStatus,
    stdout,
    stderr,
    compileOutput,
    timeMs,
    memoryKb
  };
}
