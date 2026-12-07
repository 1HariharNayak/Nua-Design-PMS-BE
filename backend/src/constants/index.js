export const APP_NAME = 'NUA-PM';
export const API_PREFIX = '/api/v1';

export { ROLES, ACCOUNT_STATUSES } from './roles.js';

export const PROJECT_TYPES = Object.freeze([
  'Residence',
  'Residential',
  'Apartment',
  'Group Housing',
  'Shopping Mall',
  'Commercial',
  'IT Office',
  'Guest House',
  'Hotel',
  'School',
  'Temple',
  'Interior Office',
  'Interior Residence',
  'Mixed Use',
  'Godown',
  'Other',
]);

export const PROJECT_STATUSES = Object.freeze([
  'Planning',
  'Active',
  'On Hold',
  'Completed',
  'Cancelled',
]);

export const TASK_STATUSES = Object.freeze([
  'Pending',
  'In Progress',
  'Under Review',
  'Completed',
  'On Hold',
]);

export const TASK_PRIORITIES = Object.freeze([
  'Low',
  'Medium',
  'High',
  'Urgent',
]);

export * from './permissions.js';
