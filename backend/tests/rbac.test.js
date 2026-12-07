import './setupTestEnv.js';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { PERMISSIONS, ROLES } from '../src/constants/index.js';
import {
  assertProjectAccess,
  assertTaskAccess,
  scopeQueryForUser,
} from '../src/middleware/rbac.middleware.js';
import RefreshToken from '../src/models/RefreshToken.model.js';
import User from '../src/models/User.model.js';
import { seedUsers } from '../src/utils/seedUsers.js';

const TEST_PASS = 'NuaRbac@2026';

const loginAs = async (email, password = TEST_PASS) => {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(res.status, 200, `Expected login 200 for ${email}, got ${res.status}`);
  const cookies = res.headers['set-cookie'] || [];
  const refreshCookie = cookies.find((c) => c.startsWith('nua_refresh_token=')) || '';
  return {
    user: res.body.data.user,
    token: res.body.data.accessToken,
    cookie: refreshCookie,
  };
};

describe('Phase 4 RBAC Middleware, Resource Permissions & User Governance API', () => {
  let superAdminSession;
  let adminSession;
  let employeeSession;
  let otherEmployee;

  before(async () => {
    await connectDB(process.env.MONGODB_URI);
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
    await seedUsers({ initialPassword: TEST_PASS });

    superAdminSession = await loginAs('anant@nuadesigns.local');
    adminSession = await loginAs('bikash@nuadesigns.local');
    employeeSession = await loginAs('avijit@nuadesigns.local');
    otherEmployee = await User.findOne({ email: 'himanshu@nuadesigns.local' });
  });

  after(async () => {
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
    await disconnectDB();
  });

  it('rejects unauthenticated requests to /rbac and /users with 401', async () => {
    const rbacMe = await request(app).get('/api/v1/rbac/me');
    const rbacMatrix = await request(app).get('/api/v1/rbac/matrix');
    const usersList = await request(app).get('/api/v1/users');
    const directory = await request(app).get('/api/v1/users/directory');

    assert.equal(rbacMe.status, 401);
    assert.equal(rbacMatrix.status, 401);
    assert.equal(usersList.status, 401);
    assert.equal(directory.status, 401);
  });

  it('resolves exact backend permissions per role on /api/v1/rbac/me and restricts /matrix to Super Admin', async () => {
    const saRes = await request(app)
      .get('/api/v1/rbac/me')
      .set('Authorization', `Bearer ${superAdminSession.token}`);
    assert.equal(saRes.status, 200);
    assert.equal(saRes.body.data.role, ROLES.SUPER_ADMIN);
    assert.equal(saRes.body.data.capabilities.canManageUsers, true);
    assert.equal(saRes.body.data.capabilities.canDeleteProject, true);
    assert.equal(saRes.body.data.capabilities.canManageSettings, true);
    assert.ok(saRes.body.data.permissions.includes(PERMISSIONS.SETTINGS_MANAGE));

    const adminRes = await request(app)
      .get('/api/v1/rbac/me')
      .set('Authorization', `Bearer ${adminSession.token}`);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.data.role, ROLES.ADMIN);
    assert.equal(adminRes.body.data.capabilities.canManageUsers, false);
    assert.equal(adminRes.body.data.capabilities.canCreateProject, false);
    assert.equal(adminRes.body.data.capabilities.canReviewTasks, true);
    assert.equal(adminRes.body.data.capabilities.canViewReports, true);
    assert.equal(adminRes.body.data.capabilities.canManageSettings, false);

    const empRes = await request(app)
      .get('/api/v1/rbac/me')
      .set('Authorization', `Bearer ${employeeSession.token}`);
    assert.equal(empRes.status, 200);
    assert.equal(empRes.body.data.role, ROLES.EMPLOYEE);
    assert.equal(empRes.body.data.capabilities.canReviewTasks, false);
    assert.equal(empRes.body.data.capabilities.canViewReports, false);
    assert.equal(empRes.body.data.capabilities.canUpdateOwnTaskProgress, true);

    const saMatrix = await request(app)
      .get('/api/v1/rbac/matrix')
      .set('Authorization', `Bearer ${superAdminSession.token}`);
    assert.equal(saMatrix.status, 200);
    assert.ok(Array.isArray(saMatrix.body.data.matrix.SUPER_ADMIN));

    const adminMatrix = await request(app)
      .get('/api/v1/rbac/matrix')
      .set('Authorization', `Bearer ${adminSession.token}`);
    assert.equal(adminMatrix.status, 403);

    const empMatrix = await request(app)
      .get('/api/v1/rbac/matrix')
      .set('Authorization', `Bearer ${employeeSession.token}`);
    assert.equal(empMatrix.status, 403);
  });

  it('enforces directory vs full user roster and self-or-permission guards on /api/v1/users', async () => {
    const empDir = await request(app)
      .get('/api/v1/users/directory')
      .set('Authorization', `Bearer ${employeeSession.token}`);
    assert.equal(empDir.status, 200);
    assert.equal(empDir.body.data.users.length, 9);
    assert.equal(empDir.body.data.users[0].phone, undefined);
    assert.equal(empDir.body.data.users[0].password, undefined);

    const empFullList = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${employeeSession.token}`);
    assert.equal(empFullList.status, 403);

    const adminFullList = await request(app)
      .get('/api/v1/users?role=EMPLOYEE&limit=5')
      .set('Authorization', `Bearer ${adminSession.token}`);
    assert.equal(adminFullList.status, 200);
    assert.equal(adminFullList.body.data.users.length, 5);
    assert.equal(adminFullList.body.data.pagination.total, 6);

    // Employee can inspect own profile...
    const empSelf = await request(app)
      .get(`/api/v1/users/${employeeSession.user.id}`)
      .set('Authorization', `Bearer ${employeeSession.token}`);
    assert.equal(empSelf.status, 200);
    assert.equal(empSelf.body.data.user.employeeId, 'NUA-004');

    // ...but cannot inspect another member's profile (IDOR guard)
    const empOther = await request(app)
      .get(`/api/v1/users/${otherEmployee._id.toString()}`)
      .set('Authorization', `Bearer ${employeeSession.token}`);
    assert.equal(empOther.status, 403);
  });

  it('restricts user provisioning, editing, and deactivation strictly to Super Admin', async () => {
    const adminCreateAttempt = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminSession.token}`)
      .send({
        fullName: 'Unauthorized Admin Hire',
        email: 'blocked@nuadesigns.local',
        password: TEST_PASS,
        designation: 'Draftsperson',
        role: ROLES.EMPLOYEE,
      });
    assert.equal(adminCreateAttempt.status, 403);

    const empCreateAttempt = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${employeeSession.token}`)
      .send({
        fullName: 'Unauthorized Emp Hire',
        email: 'blocked2@nuadesigns.local',
        password: TEST_PASS,
        designation: 'Draftsperson',
        role: ROLES.EMPLOYEE,
      });
    assert.equal(empCreateAttempt.status, 403);

    // Super Admin cannot provision additional SUPER_ADMIN via user endpoint
    const saEscalationAttempt = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminSession.token}`)
      .send({
        fullName: 'Extra Super Admin',
        email: 'extra-sa@nuadesigns.local',
        password: TEST_PASS,
        designation: 'Executive',
        role: ROLES.SUPER_ADMIN,
      });
    assert.equal(saEscalationAttempt.status, 403);

    // Super Admin creates Employee with auto-generated employeeId (NUA-010)
    const createdEmpRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminSession.token}`)
      .send({
        fullName: 'Rohan Kulkarni',
        email: 'rohan@nuadesigns.local',
        password: TEST_PASS,
        designation: 'Structural BIM Engineer',
        phone: '+91-9000000010',
        role: ROLES.EMPLOYEE,
      });
    assert.equal(createdEmpRes.status, 201);
    assert.equal(createdEmpRes.body.data.user.employeeId, 'NUA-010');
    assert.equal(createdEmpRes.body.data.user.role, ROLES.EMPLOYEE);

    // Super Admin promotes employee to Admin
    const createdId = createdEmpRes.body.data.user.id;
    const updatedRes = await request(app)
      .patch(`/api/v1/users/${createdId}`)
      .set('Authorization', `Bearer ${superAdminSession.token}`)
      .send({ role: ROLES.ADMIN, designation: 'Lead BIM Coordinator' });
    assert.equal(updatedRes.status, 200);
    assert.equal(updatedRes.body.data.user.role, ROLES.ADMIN);
    assert.equal(updatedRes.body.data.user.designation, 'Lead BIM Coordinator');

    // Prevent self-deactivation for Super Admin
    const selfDeactivateRes = await request(app)
      .patch(`/api/v1/users/${superAdminSession.user.id}/status`)
      .set('Authorization', `Bearer ${superAdminSession.token}`)
      .send({ accountStatus: 'Inactive' });
    assert.equal(selfDeactivateRes.status, 400);

    // Log in as newly created user, then deactivate via Super Admin and verify refresh revocation
    const rohanSession = await loginAs('rohan@nuadesigns.local');
    const deactivateRes = await request(app)
      .patch(`/api/v1/users/${createdId}/status`)
      .set('Authorization', `Bearer ${superAdminSession.token}`)
      .send({ accountStatus: 'Inactive' });
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.body.data.user.accountStatus, 'Inactive');

    const rohanRefreshAfterDeactivate = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rohanSession.cookie);
    assert.equal(rohanRefreshAfterDeactivate.status, 401);
  });

  it('enforces resource-level project, task, separation-of-duties, and query scoping rules', () => {
    const superAdminId = new mongoose.Types.ObjectId();
    const adminAId = new mongoose.Types.ObjectId();
    const adminBId = new mongoose.Types.ObjectId();
    const empAId = new mongoose.Types.ObjectId();
    const empBId = new mongoose.Types.ObjectId();

    const superAdmin = { _id: superAdminId, role: ROLES.SUPER_ADMIN };
    const adminA = { _id: adminAId, role: ROLES.ADMIN };
    const adminB = { _id: adminBId, role: ROLES.ADMIN };
    const empA = { _id: empAId, role: ROLES.EMPLOYEE };
    const empB = { _id: empBId, role: ROLES.EMPLOYEE };

    const projectA = {
      _id: new mongoose.Types.ObjectId(),
      projectManager: adminAId,
      admins: [adminAId],
      teamMembers: [empAId],
    };

    const taskOwnedByEmpA = {
      _id: new mongoose.Types.ObjectId(),
      project: projectA,
      assignedTo: [empAId],
      assignedBy: adminAId,
    };

    const taskAssignedToAdminA = {
      _id: new mongoose.Types.ObjectId(),
      project: projectA,
      assignedTo: [adminAId],
      assignedBy: superAdminId,
    };

    // Project access checks
    assert.equal(assertProjectAccess(superAdmin, projectA, { requireManage: true }), true);
    assert.equal(assertProjectAccess(adminA, projectA, { requireManage: true }), true);
    assert.throws(() => assertProjectAccess(adminB, projectA, { requireManage: false }), /not assigned/);
    assert.equal(assertProjectAccess(empA, projectA, { requireManage: false }), true);
    assert.throws(() => assertProjectAccess(empA, projectA, { requireManage: true }), /Employees cannot modify/);
    assert.throws(() => assertProjectAccess(empB, projectA, { requireManage: false }), /not assigned/);

    // Task access & separation of duties checks
    assert.equal(assertTaskAccess(empA, taskOwnedByEmpA, { action: 'progress' }), true);
    assert.equal(assertTaskAccess(empA, taskOwnedByEmpA, { action: 'submit' }), true);
    assert.throws(() => assertTaskAccess(empA, taskOwnedByEmpA, { action: 'review' }), /Employees cannot perform/);
    assert.throws(() => assertTaskAccess(empA, taskOwnedByEmpA, { action: 'edit' }), /Employees cannot perform/);
    assert.throws(() => assertTaskAccess(empB, taskOwnedByEmpA, { action: 'view' }), /only access tasks assigned/);

    // Admin A can approve Emp A's task in Project A, but cannot self-approve a task assigned to Admin A
    assert.equal(assertTaskAccess(adminA, taskOwnedByEmpA, { action: 'review' }), true);
    assert.throws(
      () => assertTaskAccess(adminA, taskAssignedToAdminA, { action: 'review' }),
      /cannot approve or reject their own/
    );

    // Unassigned Admin B cannot review or view Project A tasks
    assert.throws(() => assertTaskAccess(adminB, taskOwnedByEmpA, { action: 'view' }), /not assigned/);

    // Role query scoping
    assert.deepEqual(scopeQueryForUser(superAdmin, 'project'), {});
    assert.deepEqual(scopeQueryForUser(empA, 'task'), { assignedTo: empAId });
    assert.deepEqual(scopeQueryForUser(empA, 'activity'), { actor: empAId });
    assert.ok(Array.isArray(scopeQueryForUser(adminA, 'project').$or));
  });
});
