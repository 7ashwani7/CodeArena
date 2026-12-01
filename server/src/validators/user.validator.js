import mongoose from 'mongoose';

const PUBLIC_USERNAME_REGEX = /^[a-zA-Z0-9_]{3,30}$/;
const SUPPORTED_LANGUAGES = ['javascript', 'python', 'cpp', 'java'];
const PUBLIC_SUBMISSION_TYPES = ['accepted', 'all'];
const BOOKMARK_DIFFICULTIES = ['easy', 'medium', 'hard'];
const BOOKMARK_STATUSES = ['all', 'solved', 'attempted', 'unsolved'];

function validateAvatarField(value, fieldName, errors) {
  if (typeof value !== 'string') {
    errors.push({ field: fieldName, message: 'Avatar URL must be a string.' });
    return;
  }
  const trimmed = value.trim();
  if (trimmed.length > 500) {
    errors.push({ field: fieldName, message: 'Avatar URL cannot exceed 500 characters.' });
    return;
  }
  if (trimmed.length > 0) {
    const isRelativeSafe =
      trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\');
    const isSafeUrl =
      trimmed.startsWith('https://') || trimmed.startsWith('http://') || isRelativeSafe;
    if (!isSafeUrl) {
      errors.push({
        field: fieldName,
        message: 'Avatar URL must start with https://, http://, or /.'
      });
    }
  }
}

function validatePaginationFields(query, errors) {
  const { page, limit } = query || {};

  if (page !== undefined) {
    const parsedPage = Number(page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      errors.push({ field: 'page', message: 'Page must be a positive integer' });
    }
  }

  if (limit !== undefined) {
    const parsedLimit = Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      errors.push({ field: 'limit', message: 'Limit must be an integer between 1 and 50' });
    }
  }
}

/**
 * Validate user profile update payload.
 */
export function validateUpdateProfile(req) {
  const errors = [];
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { name, bio, targetRole, avatar, avatarUrl } = body;

  if (name !== undefined) {
    if (typeof name !== 'string') {
      errors.push({ field: 'name', message: 'Name must be a string.' });
    } else {
      const sanitizedName = name.replace(/[<>]/g, '').trim();
      if (sanitizedName.length > 60) {
        errors.push({ field: 'name', message: 'Name cannot exceed 60 characters.' });
      } else if (req.body && typeof req.body === 'object') {
        req.body.name = sanitizedName;
      }
    }
  }

  if (bio !== undefined) {
    if (typeof bio !== 'string') {
      errors.push({ field: 'bio', message: 'Bio must be a string.' });
    } else if (bio.trim().length > 500) {
      errors.push({ field: 'bio', message: 'Bio cannot exceed 500 characters.' });
    }
  }

  if (targetRole !== undefined) {
    if (typeof targetRole !== 'string') {
      errors.push({ field: 'targetRole', message: 'Target role must be a string.' });
    } else if (targetRole.trim().length > 100) {
      errors.push({ field: 'targetRole', message: 'Target role cannot exceed 100 characters.' });
    }
  }

  if (avatar !== undefined) {
    validateAvatarField(avatar, 'avatar', errors);
  }

  if (avatarUrl !== undefined) {
    validateAvatarField(avatarUrl, 'avatarUrl', errors);
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validate problemId URL parameter.
 */
export function validateProblemIdParam(req) {
  const errors = [];
  const { problemId } = req.params;

  if (!problemId || !mongoose.Types.ObjectId.isValid(problemId)) {
    errors.push({ field: 'problemId', message: 'Invalid problem ID format.' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validate public username URL parameter.
 */
export function validatePublicUsernameParam(req) {
  const errors = [];
  const raw = typeof req.params?.username === 'string' ? req.params.username.trim() : '';

  if (!raw || raw.toLowerCase() === 'me' || !PUBLIC_USERNAME_REGEX.test(raw)) {
    errors.push({
      field: 'username',
      message: 'Username must be 3-30 alphanumeric or underscore characters.'
    });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validate bookmark pagination and filter query parameters.
 */
export function validateBookmarkQuery(req) {
  const errors = [];
  validatePaginationFields(req.query, errors);

  const { search, difficulty, topic, status } = req.query || {};

  if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
    errors.push({ field: 'search', message: 'Search term must be a string up to 100 characters.' });
  }

  if (difficulty !== undefined) {
    if (
      typeof difficulty !== 'string' ||
      (difficulty.toLowerCase() !== 'all' && !BOOKMARK_DIFFICULTIES.includes(difficulty.toLowerCase()))
    ) {
      errors.push({ field: 'difficulty', message: 'Difficulty must be one of: Easy, Medium, Hard.' });
    }
  }

  if (topic !== undefined && (typeof topic !== 'string' || topic.length > 100)) {
    errors.push({ field: 'topic', message: 'Topic filter must be a string up to 100 characters.' });
  }

  if (status !== undefined) {
    if (typeof status !== 'string' || !BOOKMARK_STATUSES.includes(status.toLowerCase())) {
      errors.push({
        field: 'status',
        message: 'Status must be one of: all, solved, attempted, unsolved.'
      });
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validate public submission feed query parameters and username parameter.
 */
export function validatePublicSubmissionsQuery(req) {
  const { errors } = validatePublicUsernameParam(req);
  validatePaginationFields(req.query, errors);

  const { type, language } = req.query || {};
  if (type !== undefined && !PUBLIC_SUBMISSION_TYPES.includes(String(type).toLowerCase())) {
    errors.push({ field: 'type', message: 'Type must be either accepted or all.' });
  }

  if (language !== undefined && !SUPPORTED_LANGUAGES.includes(String(language).toLowerCase())) {
    errors.push({
      field: 'language',
      message: `Language must be one of: ${SUPPORTED_LANGUAGES.join(', ')}.`
    });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}
