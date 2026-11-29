import test from 'node:test';
import assert from 'node:assert/strict';
import { e02Status } from '../services/stocktrainClient.js';
import { AppError } from '../utils/errors.js';

test('Flask healthy: online and ready, with the experiment shown', async () => {
  const r = await e02Status(async () => ({ status: 'ok', experiment_id: 'E02_H5', horizon: 5 }));
  assert.deepEqual(r, { online: true, ready: true, experimentId: 'E02_H5', horizon: 5 });
});

test('Flask answers with an error (database or bundle fault): online but not ready', async () => {
  const r = await e02Status(async () => { throw new AppError(502, 'E02_API_ERROR', 'x'); });
  assert.equal(r.online, true);
  assert.equal(r.ready, false);
});

test('Flask unreachable or timed out: offline', async () => {
  for (const code of ['E02_API_UNAVAILABLE']) {
    const r = await e02Status(async () => { throw new AppError(503, code, 'x'); });
    assert.deepEqual([r.online, r.ready], [false, false]);
  }
  const t = await e02Status(async () => { throw new Error('boom'); });
  assert.deepEqual([t.online, t.ready], [false, false]);
});

test('a status other than ok is not ready', async () => {
  const r = await e02Status(async () => ({ status: 'degraded' }));
  assert.deepEqual([r.online, r.ready], [true, false]);
});
