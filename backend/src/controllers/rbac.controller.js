import { ROLES } from '../constants/index.js';
import {
  PERMISSIONS,
  ROLE_HIERARCHY,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  roleHasPermission,
} from '../constants/permissions.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getMyPermissions = (req, res) => {
  const role = req.user.role;
  const permissions = getPermissionsForRole(role);

  return sendSuccess(res, {
    message: 'Role permissions resolved',
    data: {
      role,
      rank: ROLE_HIERARCHY[role] || 0,
      permissions,
      capabilities: {
        canManageUsers: roleHasPermission(role, PERMISSIONS.USERS_CREATE_EMPLOYEE),
        canCreateProject: roleHasPermission(role, PERMISSIONS.PROJECTS_CREATE),
        canEditProject:
          roleHasPermission(role, PERMISSIONS.PROJECTS_UPDATE_ANY) ||
          roleHasPermission(role, PERMISSIONS.PROJECTS_UPDATE_ASSIGNED),
        canDeleteProject: roleHasPermission(role, PERMISSIONS.PROJECTS_DELETE),
        canAssignProjectAdmins: roleHasPermission(role, PERMISSIONS.PROJECTS_ASSIGN_ADMINS),
        canAssignProjectEmployees: roleHasPermission(role, PERMISSIONS.PROJECTS_ASSIGN_EMPLOYEES),
        canCreateTask: roleHasPermission(role, PERMISSIONS.TASKS_CREATE),
        canAssignTasks: roleHasPermission(role, PERMISSIONS.TASKS_ASSIGN),
        canReviewTasks: roleHasPermission(role, PERMISSIONS.TASKS_REVIEW_APPROVE),
        canUpdateOwnTaskProgress: roleHasPermission(role, PERMISSIONS.TASKS_UPDATE_OWN_PROGRESS),
        canSubmitTaskForReview: roleHasPermission(role, PERMISSIONS.TASKS_SUBMIT_REVIEW),
        canViewReports:
          roleHasPermission(role, PERMISSIONS.REPORTS_VIEW_ALL) ||
          roleHasPermission(role, PERMISSIONS.REPORTS_VIEW_ASSIGNED),
        canViewAllActivity: roleHasPermission(role, PERMISSIONS.ACTIVITY_VIEW_ALL),
        canManageSettings: roleHasPermission(role, PERMISSIONS.SETTINGS_MANAGE),
      },
    },
  });
};

export const getPermissionMatrix = (req, res) => {
  return sendSuccess(res, {
    message: 'RBAC permission matrix retrieved',
    data: {
      roles: Object.values(ROLES),
      hierarchy: ROLE_HIERARCHY,
      permissions: PERMISSIONS,
      matrix: ROLE_PERMISSIONS,
    },
  });
};
