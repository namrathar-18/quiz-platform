import 'dotenv/config';
import http from 'http';
import app from './app.js';
import { connectDB } from './config/db.js';
import { connectRedis } from './config/redis.js';
import { initSocketIO } from './socket/index.js';

const PORT = process.env.PORT || 4000;

async function start() {
  const required = ['JWT_SECRET', 'MONGODB_URI', 'REDIS_URL'];
  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
  }

  await connectDB(process.env.MONGODB_URI);
  await connectRedis(process.env.REDIS_URL);

  const server = http.createServer(app);
  initSocketIO(server);

  server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
