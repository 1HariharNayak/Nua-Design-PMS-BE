import { Router } from 'express';
import * as rbacController from '../controllers/rbac.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { ROLES } from '../constants/index.js';

const router = Router();

router.use(authenticate);

router.get('/me', rbacController.getMyPermissions);
router.get('/matrix', authorize(ROLES.SUPER_ADMIN), rbacController.getPermissionMatrix);

export default router;
