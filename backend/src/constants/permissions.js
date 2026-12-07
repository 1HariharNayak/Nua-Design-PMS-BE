import { ROLES } from './roles.js';

export const ROLE_HIERARCHY = Object.freeze({
  [ROLES.SUPER_ADMIN]: 3,
  [ROLES.ADMIN]: 2,
  [ROLES.EMPLOYEE]: 1,
});

export const PERMISSIONS = Object.freeze({
  // User & account governance
  USERS_LIST: 'users:list',
  USERS_READ_DIRECTORY: 'users:read_directory',
  USERS_READ_ANY: 'users:read_any',
  USERS_CREATE_ADMIN: 'users:create_admin',
  USERS_CREATE_EMPLOYEE: 'users:create_employee',
  USERS_UPDATE_ANY: 'users:update_any',
  USERS_MANAGE_STATUS: 'users:manage_status',

  // Project lifecycle & assignments
  PROJECTS_CREATE: 'projects:create',
  PROJECTS_READ_ALL: 'projects:read_all',
  PROJECTS_READ_ASSIGNED: 'projects:read_assigned',
  PROJECTS_UPDATE_ANY: 'projects:update_any',
  PROJECTS_UPDATE_ASSIGNED: 'projects:update_assigned',
  PROJECTS_DELETE: 'projects:delete',
  PROJECTS_ASSIGN_ADMINS: 'projects:assign_admins',
  PROJECTS_ASSIGN_EMPLOYEES: 'projects:assign_employees',

  // Task workflow, execution & review
  TASKS_CREATE: 'tasks:create',
  TASKS_READ_ALL: 'tasks:read_all',
  TASKS_READ_ASSIGNED: 'tasks:read_assigned',
  TASKS_ASSIGN: 'tasks:assign',
  TASKS_UPDATE_ANY: 'tasks:update_any',
  TASKS_UPDATE_OWN_PROGRESS: 'tasks:update_own_progress',
  TASKS_SUBMIT_REVIEW: 'tasks:submit_review',
  TASKS_REVIEW_APPROVE: 'tasks:review_approve',
  TASKS_DELETE: 'tasks:delete',
  TASKS_COMMENT: 'tasks:comment',
  TASKS_UPLOAD: 'tasks:upload',

  // Operational analytics, logs, notifications & governance
  REPORTS_VIEW_ALL: 'reports:view_all',
  REPORTS_VIEW_ASSIGNED: 'reports:view_assigned',
  ACTIVITY_VIEW_ALL: 'activity:view_all',
  ACTIVITY_VIEW_OWN: 'activity:view_own',
  NOTIFICATIONS_VIEW_ALL: 'notifications:view_all',
  NOTIFICATIONS_VIEW_OWN: 'notifications:view_own',
  SETTINGS_MANAGE: 'settings:manage',
});

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.SUPER_ADMIN]: Object.freeze(Object.values(PERMISSIONS)),

  [ROLES.ADMIN]: Object.freeze([
    PERMISSIONS.USERS_LIST,
    PERMISSIONS.USERS_READ_DIRECTORY,
    PERMISSIONS.USERS_READ_ANY,
    PERMISSIONS.PROJECTS_READ_ASSIGNED,
    PERMISSIONS.PROJECTS_UPDATE_ASSIGNED,
    PERMISSIONS.PROJECTS_ASSIGN_EMPLOYEES,
    PERMISSIONS.TASKS_CREATE,
    PERMISSIONS.TASKS_READ_ASSIGNED,
    PERMISSIONS.TASKS_ASSIGN,
    PERMISSIONS.TASKS_UPDATE_OWN_PROGRESS,
    PERMISSIONS.TASKS_SUBMIT_REVIEW,
    PERMISSIONS.TASKS_REVIEW_APPROVE,
    PERMISSIONS.TASKS_COMMENT,
    PERMISSIONS.TASKS_UPLOAD,
    PERMISSIONS.REPORTS_VIEW_ASSIGNED,
    PERMISSIONS.ACTIVITY_VIEW_OWN,
    PERMISSIONS.NOTIFICATIONS_VIEW_OWN,
  ]),

  [ROLES.EMPLOYEE]: Object.freeze([
    PERMISSIONS.USERS_READ_DIRECTORY,
    PERMISSIONS.PROJECTS_READ_ASSIGNED,
    PERMISSIONS.TASKS_READ_ASSIGNED,
    PERMISSIONS.TASKS_UPDATE_OWN_PROGRESS,
    PERMISSIONS.TASKS_SUBMIT_REVIEW,
    PERMISSIONS.TASKS_COMMENT,
    PERMISSIONS.TASKS_UPLOAD,
    PERMISSIONS.ACTIVITY_VIEW_OWN,
    PERMISSIONS.NOTIFICATIONS_VIEW_OWN,
  ]),
});

export const getPermissionsForRole = (role) => ROLE_PERMISSIONS[role] || [];

export const roleHasPermission = (role, permission) => {
  if (!role || !permission) return false;
  return getPermissionsForRole(role).includes(permission);
};

export const getRoleRank = (role) => ROLE_HIERARCHY[role] || 0;

export const hasHigherOrEqualRole = (actorRole, targetRole) =>
  getRoleRank(actorRole) >= getRoleRank(targetRole);
