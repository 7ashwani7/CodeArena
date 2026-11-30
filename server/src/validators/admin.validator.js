import mongoose from 'mongoose';

const VALID_ROLES = new Set(['all', 'user', 'admin']);
const VALID_SUBMISSION_STATUSES = new Set([
  'all',
  'Pending',
  'Accepted',
  'Wrong Answer',
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Runtime Error',
  'Compilation Error',
  'Internal Error'
]);
const VALID_LANGUAGES = new Set(['all', 'javascript', 'python', 'cpp', 'java']);
const VALID_OVERVIEW_DAYS = new Set([7, 30, 90]);

function validatePaginationQuery(query, errors) {
  const { page, limit } = query || {};

  if (page !== undefined) {
    const parsedPage = Number(page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      errors.push({ field: 'page', message: 'Page must be a positive integer.' });
    }
  }

  if (limit !== undefined) {
    const parsedLimit = Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      errors.push({ field: 'limit', message: 'Limit must be an integer between 1 and 100.' });
    }
  }
}

export function validateAdminOverviewQuery(req) {
  const errors = [];
  const { days } = req.query || {};

  if (days !== undefined) {
    const parsed = Number(days);
    if (!Number.isInteger(parsed) || !VALID_OVERVIEW_DAYS.has(parsed)) {
      errors.push({ field: 'days', message: 'Days window must be 7, 30, or 90.' });
    }
  }

  return { isValid: errors.length === 0, errors };
}

export function validateAdminUsersQuery(req) {
  const errors = [];
  validatePaginationQuery(req.query, errors);

  const { search, role } = req.query || {};
  if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
    errors.push({ field: 'search', message: 'Search query must be a string up to 100 characters.' });
  }

  if (role !== undefined && (typeof role !== 'string' || !VALID_ROLES.has(role.toLowerCase()))) {
    errors.push({ field: 'role', message: 'Role filter must be one of: all, user, admin.' });
  }

  return { isValid: errors.length === 0, errors };
}

export function validateAdminUserRoleUpdate(req) {
  const errors = [];
  const { id } = req.params || {};
  const { role } = req.body || {};

  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    errors.push({ field: 'id', message: 'Invalid user ID format.' });
  }

  if (!role || (role !== 'user' && role !== 'admin')) {
    errors.push({ field: 'role', message: 'Role must be either user or admin.' });
  }

  return { isValid: errors.length === 0, errors };
}

export function validateAdminSubmissionsQuery(req) {
  const errors = [];
  validatePaginationQuery(req.query, errors);

  const { search, status, language } = req.query || {};

  if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
    errors.push({ field: 'search', message: 'Search query must be a string up to 100 characters.' });
  }

  if (status !== undefined && (typeof status !== 'string' || !VALID_SUBMISSION_STATUSES.has(status))) {
    errors.push({ field: 'status', message: 'Invalid submission verdict filter.' });
  }

  if (
    language !== undefined &&
    (typeof language !== 'string' || !VALID_LANGUAGES.has(language.toLowerCase()))
  ) {
    errors.push({
      field: 'language',
      message: 'Language filter must be all, javascript, python, cpp, or java.'
    });
  }

  return { isValid: errors.length === 0, errors };
}
