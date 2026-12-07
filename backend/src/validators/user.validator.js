import { body, param, query } from 'express-validator';
import { ACCOUNT_STATUSES, ROLES } from '../constants/index.js';
import { strongPasswordRules } from './auth.validator.js';

export const userIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid user ID format'),
];

export const listUsersValidator = [
  query('role')
    .optional()
    .isIn(Object.values(ROLES))
    .withMessage('Invalid role filter'),
  query('accountStatus')
    .optional()
    .isIn(ACCOUNT_STATUSES)
    .withMessage('Invalid account status filter'),
  query('q')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search query cannot exceed 100 characters'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
];

export const createUserValidator = [
  body('employeeId')
    .optional({ checkFalsy: true })
    .isString()
    .trim()
    .toUpperCase()
    .matches(/^[A-Z0-9-]{3,20}$/)
    .withMessage('Employee ID must be 3-20 alphanumeric/hyphen characters'),
  body('fullName')
    .isString()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Provide a valid email address')
    .normalizeEmail(),
  strongPasswordRules('password'),
  body('designation')
    .isString()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Designation must be between 2 and 80 characters'),
  body('phone')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 30 })
    .withMessage('Phone number cannot exceed 30 characters'),
  body('role')
    .isString()
    .isIn(Object.values(ROLES))
    .withMessage('Valid user role is required'),
];

export const updateUserValidator = [
  ...userIdParamValidator,
  body('employeeId')
    .optional()
    .isString()
    .trim()
    .toUpperCase()
    .matches(/^[A-Z0-9-]{3,20}$/)
    .withMessage('Employee ID must be 3-20 alphanumeric/hyphen characters'),
  body('fullName')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('designation')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Designation must be between 2 and 80 characters'),
  body('phone')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 30 })
    .withMessage('Phone number cannot exceed 30 characters'),
  body('role')
    .optional()
    .isString()
    .isIn(Object.values(ROLES))
    .withMessage('Invalid role specified'),
];

export const updateUserStatusValidator = [
  ...userIdParamValidator,
  body('accountStatus')
    .isString()
    .isIn(ACCOUNT_STATUSES)
    .withMessage(`accountStatus must be one of: ${ACCOUNT_STATUSES.join(', ')}`),
];
