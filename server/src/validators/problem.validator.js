const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const VALID_COMPLETION_STATUSES = new Set(['all', 'solved', 'attempted', 'unsolved']);
const VALID_SORT_OPTIONS = new Set([
  'newest',
  'oldest',
  'title_asc',
  'title_desc',
  'difficulty_asc',
  'difficulty_desc',
  'acceptance_desc',
  'acceptance_asc'
]);

/**
 * Validates query parameters for GET /api/problems.
 */
export function validateProblemQuery(req) {
  const errors = [];
  const { page, limit, difficulty, topic, search, status, sort, bookmarked } = req.query;

  if (page !== undefined) {
    const parsedPage = Number(page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      errors.push({ field: 'page', message: 'Page must be a positive integer greater than 0' });
    }
  }

  if (limit !== undefined) {
    const parsedLimit = Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      errors.push({ field: 'limit', message: 'Limit must be an integer between 1 and 50' });
    }
  }

  if (difficulty !== undefined) {
    if (typeof difficulty !== 'string' || !VALID_DIFFICULTIES.has(difficulty.toLowerCase())) {
      errors.push({ field: 'difficulty', message: 'Difficulty must be one of: Easy, Medium, Hard' });
    }
  }

  if (topic !== undefined) {
    if (typeof topic !== 'string' || topic.length > 100) {
      errors.push({ field: 'topic', message: 'Topic filter must be a string up to 100 characters' });
    }
  }

  if (search !== undefined) {
    if (typeof search !== 'string' || search.length > 100) {
      errors.push({ field: 'search', message: 'Search term must be a string up to 100 characters' });
    }
  }

  if (status !== undefined) {
    if (typeof status !== 'string' || !VALID_COMPLETION_STATUSES.has(status.toLowerCase())) {
      errors.push({ field: 'status', message: 'Status must be one of: all, solved, attempted, unsolved' });
    }
  }

  if (sort !== undefined) {
    if (typeof sort !== 'string' || !VALID_SORT_OPTIONS.has(sort.toLowerCase())) {
      errors.push({
        field: 'sort',
        message: 'Sort must be one of: newest, oldest, title_asc, title_desc, difficulty_asc, difficulty_desc, acceptance_desc, acceptance_asc'
      });
    }
  }

  if (bookmarked !== undefined && bookmarked !== 'true' && bookmarked !== 'false') {
    errors.push({ field: 'bookmarked', message: 'Bookmarked filter must be true or false' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validates slug param for GET /api/problems/:slug.
 */
export function validateProblemSlug(req) {
  const errors = [];
  const { slug } = req.params;

  if (!slug || typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    errors.push({
      field: 'slug',
      message: 'Slug must contain only lowercase alphanumeric characters separated by single hyphens'
    });
  } else if (slug.length < 2 || slug.length > 100) {
    errors.push({
      field: 'slug',
      message: 'Slug length must be between 2 and 100 characters'
    });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

const VALID_STATUSES = new Set(['published', 'draft', 'archived']);
const RESERVED_PROBLEM_SLUGS = new Set(['admin', 'all']);
const VALID_STARTER_LANGS = new Set(['javascript', 'python', 'cpp', 'java']);
const MAX_TEST_CASE_TEXT_LENGTH = 50000;

/**
 * Shared validator for a single judge/sample test case object.
 */
function validateSingleTestCase(tc, fieldPrefix, errors) {
  if (!tc || typeof tc !== 'object' || Array.isArray(tc)) {
    errors.push({ field: fieldPrefix || 'testCase', message: 'Test case must be an object' });
    return;
  }

  const prefix = fieldPrefix ? `${fieldPrefix}.` : '';
  if (tc.input === undefined || typeof tc.input !== 'string' || !tc.input.trim()) {
    errors.push({
      field: `${prefix}input`,
      message: 'Test case input is required and must be a non-empty string'
    });
  } else if (tc.input.length > MAX_TEST_CASE_TEXT_LENGTH) {
    errors.push({
      field: `${prefix}input`,
      message: `Test case input cannot exceed ${MAX_TEST_CASE_TEXT_LENGTH} characters`
    });
  }

  if (
    tc.expectedOutput === undefined ||
    typeof tc.expectedOutput !== 'string' ||
    !tc.expectedOutput.trim()
  ) {
    errors.push({
      field: `${prefix}expectedOutput`,
      message: 'Test case expected output is required and must be a non-empty string'
    });
  } else if (tc.expectedOutput.length > MAX_TEST_CASE_TEXT_LENGTH) {
    errors.push({
      field: `${prefix}expectedOutput`,
      message: `Test case expected output cannot exceed ${MAX_TEST_CASE_TEXT_LENGTH} characters`
    });
  }

  if (tc.isHidden !== undefined && typeof tc.isHidden !== 'boolean') {
    errors.push({
      field: `${prefix}isHidden`,
      message: 'Test case visibility flag isHidden must be a boolean'
    });
  }
}

/**
 * Validates problem creation/update body payload for admin routes.
 */
export function validateProblemPayload(req) {
  const errors = [];
  const body = req.body || {};

  if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
    errors.push({ field: 'title', message: 'Title is required' });
  } else if (body.title.trim().length > 200) {
    errors.push({ field: 'title', message: 'Title cannot exceed 200 characters' });
  }

  const normalizedSlug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
  if (!normalizedSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug)) {
    errors.push({ field: 'slug', message: 'Slug must contain only lowercase alphanumeric characters separated by hyphens' });
  } else if (normalizedSlug.length < 2 || normalizedSlug.length > 100) {
    errors.push({ field: 'slug', message: 'Slug length must be between 2 and 100 characters' });
  } else if (RESERVED_PROBLEM_SLUGS.has(normalizedSlug)) {
    errors.push({ field: 'slug', message: `Slug '${normalizedSlug}' is reserved and cannot be used` });
  }

  if (!body.difficulty || typeof body.difficulty !== 'string' || !['Easy', 'Medium', 'Hard'].includes(body.difficulty)) {
    errors.push({ field: 'difficulty', message: 'Difficulty must be one of: Easy, Medium, Hard' });
  }

  if (!body.description || typeof body.description !== 'string' || !body.description.trim()) {
    errors.push({ field: 'description', message: 'Description is required' });
  } else if (body.description.length > 25000) {
    errors.push({ field: 'description', message: 'Description cannot exceed 25000 characters' });
  }

  for (const optionalTextField of ['inputFormat', 'outputFormat', 'explanation']) {
    if (body[optionalTextField] !== undefined) {
      if (typeof body[optionalTextField] !== 'string') {
        errors.push({ field: optionalTextField, message: `${optionalTextField} must be a string` });
      } else if (body[optionalTextField].length > 5000) {
        errors.push({ field: optionalTextField, message: `${optionalTextField} cannot exceed 5000 characters` });
      }
    }
  }

  if (body.topics !== undefined) {
    if (!Array.isArray(body.topics)) {
      errors.push({ field: 'topics', message: 'Topics must be an array of strings' });
    } else if (body.topics.length > 20) {
      errors.push({ field: 'topics', message: 'Topics cannot exceed 20 items' });
    } else {
      body.topics.forEach((topicItem, idx) => {
        if (typeof topicItem !== 'string' || !topicItem.trim()) {
          errors.push({ field: `topics[${idx}]`, message: 'Topic must be a non-empty string' });
        } else if (topicItem.trim().length > 60) {
          errors.push({ field: `topics[${idx}]`, message: 'Topic cannot exceed 60 characters' });
        }
      });
    }
  }

  if (body.publicationStatus && !VALID_STATUSES.has(body.publicationStatus)) {
    errors.push({ field: 'publicationStatus', message: 'Publication status must be published, draft, or archived' });
  }

  if (body.timeLimitMs !== undefined) {
    const parsedTime = Number(body.timeLimitMs);
    if (!Number.isFinite(parsedTime) || parsedTime < 250 || parsedTime > 15000) {
      errors.push({
        field: 'timeLimitMs',
        message: 'Time limit must be a number between 250 and 15000 milliseconds'
      });
    }
  }

  if (body.memoryLimitMb !== undefined) {
    const parsedMemory = Number(body.memoryLimitMb);
    if (!Number.isFinite(parsedMemory) || parsedMemory < 16 || parsedMemory > 512) {
      errors.push({
        field: 'memoryLimitMb',
        message: 'Memory limit must be a number between 16 and 512 MB'
      });
    }
  }

  if (body.examples !== undefined) {
    if (!Array.isArray(body.examples)) {
      errors.push({ field: 'examples', message: 'Examples must be an array' });
    } else {
      body.examples.forEach((ex, idx) => {
        if (!ex || typeof ex !== 'object') {
          errors.push({ field: `examples[${idx}]`, message: 'Example must be an object' });
        } else {
          if (!ex.input || typeof ex.input !== 'string' || !ex.input.trim()) {
            errors.push({ field: `examples[${idx}].input`, message: 'Example input is required and must be a string' });
          }
          if (!ex.output || typeof ex.output !== 'string' || !ex.output.trim()) {
            errors.push({ field: `examples[${idx}].output`, message: 'Example output is required and must be a string' });
          }
          if (ex.explanation !== undefined && typeof ex.explanation !== 'string') {
            errors.push({ field: `examples[${idx}].explanation`, message: 'Example explanation must be a string' });
          }
        }
      });
    }
  }

  if (body.constraints !== undefined) {
    if (!Array.isArray(body.constraints)) {
      errors.push({ field: 'constraints', message: 'Constraints must be an array of strings' });
    } else {
      body.constraints.forEach((c, idx) => {
        if (typeof c !== 'string' || c.length > 500) {
          errors.push({ field: `constraints[${idx}]`, message: 'Constraint must be a string up to 500 characters' });
        }
      });
    }
  }

  if (body.starterCode !== undefined) {
    if (typeof body.starterCode !== 'object' || body.starterCode === null || Array.isArray(body.starterCode)) {
      errors.push({ field: 'starterCode', message: 'Starter code must be an object' });
    } else {
      for (const [langKey, templateVal] of Object.entries(body.starterCode)) {
        if (!VALID_STARTER_LANGS.has(langKey)) {
          errors.push({ field: `starterCode.${langKey}`, message: `Unsupported starter code language: ${langKey}` });
        } else if (typeof templateVal !== 'string' || templateVal.length > 25000) {
          errors.push({
            field: `starterCode.${langKey}`,
            message: 'Starter code template must be a string up to 25000 characters'
          });
        }
      }
    }
  }

  if (body.judgeTestCases !== undefined) {
    if (!Array.isArray(body.judgeTestCases)) {
      errors.push({ field: 'judgeTestCases', message: 'Judge test cases must be an array' });
    } else {
      body.judgeTestCases.forEach((tc, idx) => {
        validateSingleTestCase(tc, `judgeTestCases[${idx}]`, errors);
      });
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validates a single test case payload for dedicated admin test-case create/update routes.
 */
export function validateTestCasePayload(req) {
  const errors = [];
  validateSingleTestCase(req.body, '', errors);
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validates the zero-based test case index path parameter.
 */
export function validateTestCaseIndexParam(req) {
  const errors = [];
  const { index } = req.params || {};
  if (index === undefined || !/^\d+$/.test(String(index))) {
    errors.push({ field: 'index', message: 'Test case index must be a non-negative integer' });
  }
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validates publication status toggle payload
 */
export function validatePublicationToggle(req) {
  const errors = [];
  const { publicationStatus } = req.body || {};

  if (!publicationStatus || !VALID_STATUSES.has(publicationStatus)) {
    errors.push({ field: 'publicationStatus', message: 'Status must be published, draft, or archived' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validates query parameters for problem deletion (optional ?force=true)
 */
export function validateDeleteProblem(req) {
  const errors = [];
  const { force } = req.query || {};

  if (force !== undefined && force !== 'true' && force !== 'false') {
    errors.push({ field: 'force', message: 'Force parameter must be either true or false' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

const VALID_AUDIT_ACTIONS = new Set([
  'all',
  'CREATE_PROBLEM',
  'UPDATE_PROBLEM',
  'TOGGLE_PUBLICATION',
  'DELETE_PROBLEM',
  'CREATE_ADMIN',
  'UPDATE_USER_ROLE'
]);

/**
 * Validates pagination and filter query parameters for admin audit logs
 */
export function validateAdminAuditQuery(req) {
  const errors = [];
  const { page, limit, action, search } = req.query || {};

  if (page !== undefined) {
    const p = Number(page);
    if (!Number.isInteger(p) || p < 1) {
      errors.push({ field: 'page', message: 'Page must be a positive integer greater than 0' });
    }
  }

  if (limit !== undefined) {
    const l = Number(limit);
    if (!Number.isInteger(l) || l < 1 || l > 100) {
      errors.push({ field: 'limit', message: 'Limit must be an integer between 1 and 100' });
    }
  }

  if (action !== undefined && (typeof action !== 'string' || !VALID_AUDIT_ACTIONS.has(action))) {
    errors.push({ field: 'action', message: 'Invalid audit action filter.' });
  }

  if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
    errors.push({ field: 'search', message: 'Search query must be a string up to 100 characters.' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validates optional search, filter, and pagination parameters for GET /api/problems/admin/all
 */
export function validateAdminProblemsQuery(req) {
  const errors = [];
  const { page, limit, difficulty, publicationStatus, topic, search } = req.query || {};

  if (page !== undefined) {
    const p = Number(page);
    if (!Number.isInteger(p) || p < 1) {
      errors.push({ field: 'page', message: 'Page must be a positive integer greater than 0' });
    }
  }

  if (limit !== undefined) {
    const l = Number(limit);
    if (!Number.isInteger(l) || l < 1 || l > 100) {
      errors.push({ field: 'limit', message: 'Limit must be an integer between 1 and 100' });
    }
  }

  if (difficulty !== undefined) {
    if (
      typeof difficulty !== 'string' ||
      (difficulty.toLowerCase() !== 'all' && !VALID_DIFFICULTIES.has(difficulty.toLowerCase()))
    ) {
      errors.push({ field: 'difficulty', message: 'Difficulty must be All, Easy, Medium, or Hard' });
    }
  }

  if (publicationStatus !== undefined) {
    if (
      typeof publicationStatus !== 'string' ||
      (publicationStatus !== 'all' && !VALID_STATUSES.has(publicationStatus))
    ) {
      errors.push({
        field: 'publicationStatus',
        message: 'Publication status must be all, published, draft, or archived'
      });
    }
  }

  if (topic !== undefined && (typeof topic !== 'string' || topic.length > 100)) {
    errors.push({ field: 'topic', message: 'Topic filter must be a string up to 100 characters' });
  }

  if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
    errors.push({ field: 'search', message: 'Search term must be a string up to 100 characters' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

