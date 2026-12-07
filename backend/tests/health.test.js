import './setupTestEnv.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';

describe('Phase 1 & 3 Health & Routing', () => {
  it('GET /api/v1/health returns 200 and standardized health payload with DB metadata', async () => {
    const res = await request(app).get('/api/v1/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.app, 'NUA-PM');
    assert.equal(res.body.data.status, 'ok');
    assert.ok(res.body.data.database);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
  });

  it('Unknown route returns standardized 404 JSON response', async () => {
    const res = await request(app).get('/api/v1/non-existent');

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /Route not found/);
  });
});
