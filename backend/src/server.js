import http from 'http';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, validateRequiredEnv } from './config/env.js';
import { APP_NAME } from './constants/index.js';

const server = http.createServer(app);

export const startServer = async () => {
  validateRequiredEnv();
  await connectDB();

  return new Promise((resolve) => {
    server.listen(env.port, () => {
      console.log(`[${APP_NAME}] Backend server listening on http://localhost:${env.port}`);
      resolve(server);
    });
  });
};

const shutdown = async (signal) => {
  console.log(`[${APP_NAME}] Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error(`[${APP_NAME}] Failed to start server:`, err.message);
    process.exit(1);
  });
}

export default server;
