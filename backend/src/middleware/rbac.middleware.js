import { ROLES } from '../constants/index.js';
import { PERMISSIONS, roleHasPermission } from '../constants/permissions.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const toIdString = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val._id) return val._id.toString();
  return String(val);
};

const listHasUser = (list, userId) =>
  Array.isArray(list) && list.some((entry) => toIdString(entry) === userId);

/**
 * Requires user to possess all specified permissions.
 */
export const requirePermission = (...requiredPermissions) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }

  const missing = requiredPermissions.filter(
    (perm) => !roleHasPermission(req.user.role, perm)
  );

  if (missing.length > 0) {
    return next(
      new AppError(
        `Access denied: missing required permission (${missing.join(', ')})`,
        403
      )
    );
  }

  return next();
};

/**
 * Requires user to possess at least one of the listed permissions.
 */
export const requireAnyPermission = (...candidatePermissions) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }

  const allowed = candidatePermissions.some((perm) =>
    roleHasPermission(req.user.role, perm)
  );

  if (!allowed) {
    return next(new AppError('You do not have permission to perform this action', 403));
  }

  return next();
};

/**
 * Resource-level ownership guard: allows access if req.params[paramName]
 * matches the authenticated user ID OR if the user holds fallbackPermission.
 */
export const requireSelfOrPermission = (
  paramName = 'id',
  fallbackPermission = PERMISSIONS.USERS_READ_ANY
) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }

  const targetId = toIdString(req.params?.[paramName]);
  const actorId = toIdString(req.user._id || req.user.id);

  if (targetId && targetId === actorId) {
    return next();
  }

  if (fallbackPermission && roleHasPermission(req.user.role, fallbackPermission)) {
    return next();
  }

  return next(
    new AppError('You are only permitted to access your own resource profile', 403)
  );
};

/**
 * Prevents a user from performing destructive governance mutations on themselves
 * (e.g. self-deactivation or accidental demotion).
 */
export const preventSelfAction = (
  paramName = 'id',
  message = 'You cannot perform this action on your own account'
) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }

  const targetId = toIdString(req.params?.[paramName]);
  const actorId = toIdString(req.user._id || req.user.id);

  if (targetId && targetId === actorId) {
    return next(new AppError(message, 400));
  }

  return next();
};

/**
 * Evaluates resource-level Project authorization for SUPER_ADMIN, ADMIN, and EMPLOYEE.
 * @param {object} user Authenticated user
 * @param {object} project Project document or object
 * @param {{ requireManage?: boolean }} [options]
 */
export const assertProjectAccess = (user, project, { requireManage = false } = {}) => {
  if (!user) {
    throw new AppError('Authentication required', 401);
  }
  if (!project) {
    throw new AppError('Project resource not found', 404);
  }

  if (user.role === ROLES.SUPER_ADMIN) {
    return true;
  }

  const userId = toIdString(user._id || user.id);
  const isManager = toIdString(project.projectManager) === userId;
  const isProjectAdmin = listHasUser(project.admins, userId);
  const isTeamMember = listHasUser(project.teamMembers, userId);

  if (user.role === ROLES.ADMIN) {
    const canManageProject = isManager || isProjectAdmin;
    const canViewProject = canManageProject || isTeamMember;
    if (requireManage ? canManageProject : canViewProject) {
      return true;
    }
    throw new AppError('You are not assigned to manage or access this project', 403);
  }

  if (user.role === ROLES.EMPLOYEE) {
    if (requireManage) {
      throw new AppError('Employees cannot modify project configuration or team assignments', 403);
    }
    if (isTeamMember || isManager) {
      return true;
    }
    throw new AppError('You are not assigned to this project', 403);
  }

  throw new AppError('Access denied for this project resource', 403);
};

/**
 * Route middleware wrapper that loads a project and validates resource-level access.
 */
export const requireProjectAccess = (loadProjectFn, { requireManage = false } = {}) =>
  asyncHandler(async (req, res, next) => {
    const project = await loadProjectFn(req);
    assertProjectAccess(req.user, project, { requireManage });
    req.project = project;
    next();
  });

/**
 * Evaluates resource-level Task authorization for SUPER_ADMIN, ADMIN, and EMPLOYEE.
 * Enforces project scoping, assignee ownership, and separation of duties on approvals.
 */
export const assertTaskAccess = (user, task, { action = 'view', project = null } = {}) => {
  if (!user) {
    throw new AppError('Authentication required', 401);
  }
  if (!task) {
    throw new AppError('Task resource not found', 404);
  }

  const userId = toIdString(user._id || user.id);
  const isAssignee = listHasUser(task.assignedTo, userId);

  if (user.role === ROLES.SUPER_ADMIN) {
    return true;
  }

  if (user.role === ROLES.ADMIN) {
    const resolvedProject = project || (typeof task.project === 'object' ? task.project : null);
    if (resolvedProject) {
      assertProjectAccess(user, resolvedProject, { requireManage: false });
    } else if (!isAssignee && toIdString(task.assignedBy) !== userId) {
      throw new AppError('Task is outside your managed projects', 403);
    }

    if (action === 'review' && isAssignee) {
      throw new AppError('Assignees cannot approve or reject their own submitted tasks', 403);
    }

    return true;
  }

  if (user.role === ROLES.EMPLOYEE) {
    if (!isAssignee) {
      throw new AppError('You can only access tasks assigned to you', 403);
    }

    const allowedEmployeeActions = new Set(['view', 'progress', 'submit', 'comment', 'upload']);
    if (!allowedEmployeeActions.has(action)) {
      throw new AppError(`Employees cannot perform "${action}" on tasks`, 403);
    }

    return true;
  }

  throw new AppError('Access denied for this task resource', 403);
};

/**
 * Route middleware wrapper for resource-level Task checks.
 */
export const requireTaskAccess = (loadTaskFn, { action = 'view' } = {}) =>
  asyncHandler(async (req, res, next) => {
    const task = await loadTaskFn(req);
    assertTaskAccess(req.user, task, { action });
    req.task = task;
    next();
  });

/**
 * Generates MongoDB query filter constraints scoped by authenticated user role.
 */
export const scopeQueryForUser = (user, resourceType) => {
  if (!user) {
    throw new AppError('Authentication required', 401);
  }

  if (user.role === ROLES.SUPER_ADMIN) {
    return {};
  }

  const userId = user._id || user.id;

  if (resourceType === 'project') {
    if (user.role === ROLES.ADMIN) {
      return {
        $or: [{ projectManager: userId }, { admins: userId }, { teamMembers: userId }],
      };
    }
    return { teamMembers: userId };
  }

  if (resourceType === 'task') {
    if (user.role === ROLES.ADMIN) {
      return {
        $or: [{ assignedTo: userId }, { assignedBy: userId }],
      };
    }
    return { assignedTo: userId };
  }

  if (resourceType === 'activity') {
    return { actor: userId };
  }

  if (resourceType === 'notification') {
    return { recipient: userId };
  }

  return { createdBy: userId };
};

/**
 * Validates role governance constraints before creating or updating user accounts.
 */
export const assertCanManageUserAccount = (
  actor,
  { targetUser = null, nextRole = null, nextStatus = null } = {}
) => {
  if (!actor) {
    throw new AppError('Authentication required', 401);
  }

  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new AppError('Only Super Admin can create or modify team user accounts', 403);
  }

  if (nextRole && ![ROLES.ADMIN, ROLES.EMPLOYEE, ROLES.SUPER_ADMIN].includes(nextRole)) {
    throw new AppError('Invalid target user role specified', 422);
  }

  if (nextRole === ROLES.SUPER_ADMIN && (!targetUser || targetUser.role !== ROLES.SUPER_ADMIN)) {
    throw new AppError('Additional Super Admin accounts cannot be provisioned via this endpoint', 403);
  }

  if (targetUser) {
    const actorId = toIdString(actor._id || actor.id);
    const targetId = toIdString(targetUser._id || targetUser.id);
    if (actorId === targetId && nextStatus === 'Inactive') {
      throw new AppError('You cannot deactivate your own Super Admin account', 400);
    }
    if (
      actorId === targetId &&
      nextRole &&
      nextRole !== ROLES.SUPER_ADMIN &&
      targetUser.role === ROLES.SUPER_ADMIN
    ) {
      throw new AppError('You cannot downgrade your own Super Admin role', 400);
    }
  }
};
