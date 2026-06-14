import Redis from 'ioredis';

let redis = null;

export function getRedis() {
  if (!redis) {
    throw new Error('Redis not initialized');
  }
  return redis;
}

export async function connectRedis(url) {
  redis = new Redis(url, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
  });
  await redis.connect();
  console.log('Redis connected');
  return redis;
}
