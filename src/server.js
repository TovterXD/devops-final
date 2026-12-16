import { createApp } from './app.js';

const server = createApp();
server.listen(3000, '0.0.0.0', () => console.log('Listening on port 3000'));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}
