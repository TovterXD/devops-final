import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

async function get(port, path, json = true) {
  const res = await fetch('http://127.0.0.1:' + port + path, { signal: AbortSignal.timeout(5000) });
  assert.equal(res.status, 200, path + ' returned ' + res.status);
  return json ? res.json() : res.text();
}

async function verify() {
  const title = await get(3000, '/', false);
  assert.equal(title, 'DevOps Final Project');
  const health = await get(3000, '/health');
  assert.deepEqual(health, { status: 'ok' });
  const metrics = await get(3000, '/metrics', false);
  assert.match(metrics, /^process_resident_memory_bytes /m);
  assert.match(metrics, /^http_requests_total\{.*route="\/".*\} [1-9]/m);
  const targets = await get(9090, '/api/v1/targets');
  const app = targets.data.activeTargets.find(t => t.labels.job === 'app');
  assert.equal(app?.health, 'up');
  const grafana = await get(3001, '/api/health');
  assert.equal(grafana.database, 'ok');
  const query = encodeURIComponent('up{job="app"}');
  const viaGrafana = await get(3001, '/api/datasources/proxy/uid/prometheus/api/v1/query?query=' + query);
  assert.equal(viaGrafana.data.result[0]?.value[1], '1');
  const board = await get(3001, '/api/dashboards/uid/devops-final');
  assert.equal(board.dashboard.title, title);
  console.log('GET /          200', title);
  console.log('GET /health    200', JSON.stringify(health));
  console.log('GET /metrics   200 process_resident_memory_bytes, http_requests_total');
  console.log('Prometheus     UP ', app.scrapeUrl);
  console.log('Grafana :3001  OK ', board.dashboard.title, '| Prometheus up{job="app"} = 1');
}

for (let attempt = 1; attempt <= 20; attempt++) {
  try {
    await verify();
    break;
  } catch (error) {
    if (attempt === 20) throw error;
    if (attempt === 1) console.warn('Waiting for stack:', error.message);
    await sleep(2000);
  }
}
