const Redis = require('ioredis');
const logger = require('../utils/logger');

let redisClient = null;

const connectRedis = () => {
  try {
    const config = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      lazyConnect: true,
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      maxRetriesPerRequest: 1,
    };

    if (process.env.REDIS_PASSWORD) {
      config.password = process.env.REDIS_PASSWORD;
    }

    redisClient = new Redis(config);

    redisClient.on('connect', () => logger.info('✅ Redis connected'));
    redisClient.on('error', (err) => {
      logger.warn('⚠️ Redis error (non-fatal):', err.message);
    });
    redisClient.on('close', () => logger.warn('Redis connection closed'));

    return redisClient;
  } catch (err) {
    logger.warn('Redis not available, caching disabled:', err.message);
    return null;
  }
};

const getRedis = () => redisClient;

// Cache wrapper with fallback
const cache = {
  async get(key) {
    if (!redisClient) return null;
    try {
      const val = await redisClient.get(key);
      return val ? JSON.parse(val) : null;
    } catch { return null; }
  },
  async set(key, value, ttlSeconds = 300) {
    if (!redisClient) return;
    try {
      await redisClient.setex(key, ttlSeconds, JSON.stringify(value));
    } catch { /* silent fail */ }
  },
  async del(key) {
    if (!redisClient) return;
    try {
      await redisClient.del(key);
    } catch { /* silent fail */ }
  },
  async delPattern(pattern) {
    if (!redisClient) return;
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) await redisClient.del(...keys);
    } catch { /* silent fail */ }
  },
};

module.exports = { connectRedis, getRedis, cache };
