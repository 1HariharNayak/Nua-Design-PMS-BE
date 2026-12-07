const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const cleanObjectInPlace = (target) => {
  if (!target || typeof target !== 'object') return;

  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i += 1) {
      cleanObjectInPlace(target[i]);
    }
    return;
  }

  for (const key of Object.keys(target)) {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
      delete target[key];
      continue;
    }
    cleanObjectInPlace(target[key]);
  }
};

/**
 * Strips MongoDB operator keys ($...) and dotted paths from request inputs
 * to prevent NoSQL operator injection without reassigning req.query.
 */
export const sanitizeInputs = (req, res, next) => {
  if (req.body) cleanObjectInPlace(req.body);
  if (req.query) cleanObjectInPlace(req.query);
  if (req.params) cleanObjectInPlace(req.params);
  next();
};
