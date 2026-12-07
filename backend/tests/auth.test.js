import './setupTestEnv.js';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.model.js';
import RefreshToken from '../src/models/RefreshToken.model.js';
import { seedUsers } from '../src/utils/seedUsers.js';
import { generateOpaqueToken, hashToken } from '../src/utils/tokens.js';

const TEST_INITIAL_PASS = 'NuaTest@2026';

const extractCookie = (res) => {
  const cookies = res.headers['set-cookie'];
  if (!Array.isArray(cookies)) return '';
  return cookies.find((c) => c.startsWith('nua_refresh_token=')) || '';
};

describe('Phase 3 MongoDB, User Models & Authentication API', () => {
  before(async () => {
    await connectDB(process.env.MONGODB_URI);
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
  });

  after(async () => {
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
    await disconnectDB();
  });

  it('GET /api/v1/health reports MongoDB connected', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.database.status, 'connected');
    assert.equal(res.body.data.database.database, 'nua_design_pms_test');
  });

  it('seedUsers creates initial Super Admin, Admins, and Employees idempotently', async () => {
    const firstRun = await seedUsers({ initialPassword: TEST_INITIAL_PASS });
    assert.equal(firstRun.created, 9);
    assert.equal(firstRun.existing, 0);

    const secondRun = await seedUsers({ initialPassword: TEST_INITIAL_PASS });
    assert.equal(secondRun.created, 0);
    assert.equal(secondRun.existing, 9);

    const superAdmin = await User.findOne({ email: 'anant@nuadesigns.local' }).select('+password');
    assert.ok(superAdmin);
    assert.equal(superAdmin.role, 'SUPER_ADMIN');
    assert.notEqual(superAdmin.password, TEST_INITIAL_PASS);
    assert.equal(await superAdmin.comparePassword(TEST_INITIAL_PASS), true);
  });

  it('rejects NoSQL operator injection and invalid credentials on login', async () => {
    const injectionRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: '' }, password: TEST_INITIAL_PASS });
    assert.equal(injectionRes.status, 422);

    const wrongPassRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'anant@nuadesigns.local', password: 'WrongPassword123' });
    assert.equal(wrongPassRes.status, 401);
    assert.equal(wrongPassRes.body.success, false);
  });

  it('logs in, accesses /me, rotates refresh tokens, and detects token reuse', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'anant@nuadesigns.local', password: TEST_INITIAL_PASS });

    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);
    assert.ok(loginRes.body.data.accessToken);
    assert.equal(loginRes.body.data.user.email, 'anant@nuadesigns.local');
    assert.equal(loginRes.body.data.user.role, 'SUPER_ADMIN');
    assert.equal(loginRes.body.data.user.password, undefined);

    const initialCookie = extractCookie(loginRes);
    assert.ok(initialCookie.includes('HttpOnly'));

    const unauthMe = await request(app).get('/api/v1/auth/me');
    assert.equal(unauthMe.status, 401);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.employeeId, 'NUA-001');

    // Rotate refresh token
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookie);
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.data.accessToken);
    const rotatedCookie = extractCookie(refreshRes);
    assert.ok(rotatedCookie);
    assert.notEqual(rotatedCookie, initialCookie);

    // Replay old revoked cookie -> triggers reuse detection and invalidates rotated session too
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookie);
    assert.equal(reuseRes.status, 401);

    const revokedFollowup = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookie);
    assert.equal(revokedFollowup.status, 401);
  });

  it('supports forgot-password, reset-password, change-password, and logout', async () => {
    const unknownForgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@nuadesigns.local' });
    assert.equal(unknownForgot.status, 200);

    const rawToken = generateOpaqueToken(32);
    const emp = await User.findOne({ email: 'bikash@nuadesigns.local' });
    emp.passwordResetTokenHash = hashToken(rawToken);
    emp.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await emp.save({ validateBeforeSave: false });

    const newResetPass = `Reset#${crypto.randomBytes(3).toString('hex')}9A`;
    const badReset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'invalidtoken12345', password: newResetPass });
    assert.equal(badReset.status, 400);

    const goodReset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: rawToken, password: newResetPass });
    assert.equal(goodReset.status, 200);

    const loginAfterReset = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'bikash@nuadesigns.local', password: newResetPass });
    assert.equal(loginAfterReset.status, 200);

    const cookie = extractCookie(loginAfterReset);
    const nextPassword = `Changed#${crypto.randomBytes(3).toString('hex')}9B`;

    const changeRes = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${loginAfterReset.body.data.accessToken}`)
      .send({ currentPassword: newResetPass, newPassword: nextPassword });
    assert.equal(changeRes.status, 200);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', extractCookie(changeRes) || cookie);
    assert.equal(logoutRes.status, 200);
  });

  it('blocks deactivated users from logging in or using access tokens', async () => {
    const user = await User.findOne({ email: 'avijit@nuadesigns.local' });
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'avijit@nuadesigns.local', password: TEST_INITIAL_PASS });
    assert.equal(loginRes.status, 200);

    user.accountStatus = 'Inactive';
    await user.save();

    const blockedMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    assert.equal(blockedMe.status, 403);

    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'avijit@nuadesigns.local', password: TEST_INITIAL_PASS });
    assert.equal(blockedLogin.status, 403);
  });
});
