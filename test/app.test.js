import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import pg from 'pg';
import { createApp } from '../src/app.js';

const server = createApp();
let base;
before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(() => server.close());

test('GET / returns the project title', async () => {
  const res = await fetch(base);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'DevOps Final Project');
});

test('GET /health returns a JSON status', async () => {
  const res = await fetch(base + '/health');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('GET /metrics exports default metrics and increments a counter', async () => {
  const read = async () => {
    const res = await fetch(base + '/metrics');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /^text\/plain/);
    const metrics = await res.text();
    assert.match(metrics, /^process_resident_memory_bytes \d+/m);
    assert.match(metrics, /^# TYPE http_requests_total counter$/m);
    const match = metrics.match(/^http_requests_total\{method="GET",route="\/",status="200"\} (\d+)/m);
    return Number(match?.[1] ?? 0);
  };
  const initial = await read();
  await fetch(base + '/?example=1');
  assert.equal(await read(), initial + 1);
});

test('404 and 405 do not introduce arbitrary route labels', async () => {
  assert.equal((await fetch(base + '/missing-path')).status, 404);
  assert.equal((await fetch(base + '/health', { method: 'POST' })).status, 405);
  const metrics = await (await fetch(base + '/metrics')).text();
  assert.match(metrics, /route="unknown",status="404"/);
  assert.doesNotMatch(metrics, /missing-path/);
});

test('PostgreSQL 16 responds to SQL', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    const result = await db.query("SELECT current_setting('server_version_num')::int AS version");
    assert.equal(Math.floor(result.rows[0].version / 10000), 16);
  } finally {
    await db.end();
  }
});
