// SCRIPTURA API server entry point
const config = require('./config/config');
const app = require('./app');

const server = app.listen(config.port, () => {
  console.log(`[server] SCRIPTURA API running on http://localhost:${config.port} (${config.env})`);
});

process.on('unhandledRejection', (err) => {
  console.error('[server] Unhandled rejection:', err);
  server.close(() => process.exit(1));
});
