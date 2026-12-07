import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import {
  preventSelfAction,
  requirePermission,
  requireSelfOrPermission,
} from '../middleware/rbac.middleware.js';
import { validateRequest } from '../middleware/validate.js';
import { ROLES } from '../constants/index.js';
import { PERMISSIONS } from '../constants/permissions.js';
import {
  createUserValidator,
  listUsersValidator,
  updateUserStatusValidator,
  updateUserValidator,
  userIdParamValidator,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

// Minimal active team directory for project/task references across all signed-in roles
router.get(
  '/directory',
  requirePermission(PERMISSIONS.USERS_READ_DIRECTORY),
  userController.getDirectory
);

// Full team roster with contact & status details (Super Admin & Admin only)
router.get(
  '/',
  requirePermission(PERMISSIONS.USERS_LIST),
  listUsersValidator,
  validateRequest,
  userController.listUsers
);

// Resource-level ownership guard: Employees may view only their own profile
router.get(
  '/:id',
  userIdParamValidator,
  validateRequest,
  requireSelfOrPermission('id', PERMISSIONS.USERS_READ_ANY),
  userController.getUser
);

// Super Admin exclusive account provisioning (Admin & Employee)
router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN),
  requirePermission(PERMISSIONS.USERS_CREATE_EMPLOYEE),
  createUserValidator,
  validateRequest,
  userController.createUser
);

// Super Admin exclusive account modification
router.patch(
  '/:id',
  authorize(ROLES.SUPER_ADMIN),
  requirePermission(PERMISSIONS.USERS_UPDATE_ANY),
  updateUserValidator,
  validateRequest,
  userController.updateUser
);

// Super Admin exclusive activation / deactivation with self-lockout guard
router.patch(
  '/:id/status',
  authorize(ROLES.SUPER_ADMIN),
  requirePermission(PERMISSIONS.USERS_MANAGE_STATUS),
  preventSelfAction('id', 'You cannot deactivate your own account'),
  updateUserStatusValidator,
  validateRequest,
  userController.updateUserStatus
);

export default router;
