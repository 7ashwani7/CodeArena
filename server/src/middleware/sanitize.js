const BLOCKED_PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively strips MongoDB operator keys ($-prefixed), dotted keys in query/params,
 * and prototype-pollution keys from an object tree while preserving plain string values
 * (such as user source code or mathematical constraints).
 */
function sanitizeValue(value, { allowDotKeys = false, stripNull = true } = {}) {
  if (typeof value === 'string') {
    return stripNull && value.includes('\0') ? value.replace(/\0/g, '') : value;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      value[i] = sanitizeValue(value[i], { allowDotKeys, stripNull });
    }
    return value;
  }

  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      const isOperator = key.startsWith('$');
      const hasDot = !allowDotKeys && key.includes('.');
      if (isOperator || hasDot || BLOCKED_PROTOTYPE_KEYS.has(key)) {
        delete value[key];
      } else {
        value[key] = sanitizeValue(value[key], { allowDotKeys, stripNull });
      }
    }
  }

  return value;
}

/**
 * Express middleware defending against NoSQL operator injection, prototype pollution,
 * and null-byte smuggling across body, query, and route parameters.
 */
export function sanitizeRequestInputs(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    sanitizeValue(req.body, { allowDotKeys: false, stripNull: true });
  }
  if (req.query && typeof req.query === 'object') {
    sanitizeValue(req.query, { allowDotKeys: false, stripNull: true });
  }
  if (req.params && typeof req.params === 'object') {
    sanitizeValue(req.params, { allowDotKeys: false, stripNull: true });
  }
  next();
}
