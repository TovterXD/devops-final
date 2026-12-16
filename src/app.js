import { createServer } from 'node:http';
import { Registry, Counter, collectDefaultMetrics } from 'prom-client';

export function createApp() {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  const requests = new Counter({
    name: 'http_requests_total',
    help: 'Completed HTTP requests by method, route and response status',
    labelNames: ['method', 'route', 'status'],
    registers: [registry]
  });
  const routes = new Set(['/', '/health', '/metrics']);

  return createServer(async (req, res) => {
    const path = req.url.split('?', 1)[0];
    const route = routes.has(path) ? path : 'unknown';
    res.once('finish', () => {
      requests.inc({ method: req.method, route, status: String(res.statusCode) });
    });

    function send(code, type, body) {
      res.writeHead(code, { 'Content-Type': type });
      res.end(body);
    }

    const text = 'text/plain; charset=utf-8';
    if (route === 'unknown') return send(404, text, 'Not Found');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return send(405, text, 'Method Not Allowed');
    }
    if (route === '/') return send(200, text, 'DevOps Final Project');
    if (route === '/health') return send(200, 'application/json', JSON.stringify({ status: 'ok' }));
    try {
      send(200, registry.contentType, await registry.metrics());
    } catch {
      send(500, text, 'Metrics unavailable');
    }
  });
}
