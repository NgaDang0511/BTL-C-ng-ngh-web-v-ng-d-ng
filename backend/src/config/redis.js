const Redis = require('ioredis');
const logger = require('../utils/logger');

let redisClient = null;
let isConnecting = false;

const connectRedis = async () => {
  if (redisClient && redisClient.status === 'ready') {
    return redisClient;
  }

  if (isConnecting) {
    logger.info('Redis connection already in progress...');
    return redisClient;
  }

  try {
    isConnecting = true;

    const config = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      retryStrategy: (times) => {
        if (times > 3) {
          logger.warn('Redis connection failed after 3 attempts. Caching disabled.');
          return null; // Stop retrying
        }
        const delay = Math.min(times * 1000, 3000);
        logger.info(`Redis reconnecting in ${delay}ms... (attempt ${times})`);
        return delay;
      },
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      enableOfflineQueue: false,
      connectTimeout: 10000,
      lazyConnect: false,
    };

    if (process.env.REDIS_PASSWORD) {
      config.password = process.env.REDIS_PASSWORD;
    }

    redisClient = new Redis(config);

    redisClient.on('connect', () => {
      logger.info('🔄 Redis connecting...');
    });

    redisClient.on('ready', () => {
      logger.info('✅ Redis connected and ready');
      isConnecting = false;
    });

    redisClient.on('error', (err) => {
      logger.warn('⚠️ Redis error (non-fatal):', err.message);
      isConnecting = false;
    });

    redisClient.on('close', () => {
      logger.warn('Redis connection closed');
      isConnecting = false;
    });

    redisClient.on('reconnecting', () => {
      logger.info('🔄 Redis reconnecting...');
    });

    redisClient.on('end', () => {
      logger.warn('Redis connection ended');
      isConnecting = false;
    });

    // Wait for connection to be ready or fail
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        logger.warn('Redis connection timeout. Continuing without cache.');
        resolve();
      }, 10000);

      redisClient.once('ready', () => {
        clearTimeout(timeout);
        resolve();
      });

      redisClient.once('error', (err) => {
        clearTimeout(timeout);
        logger.warn('Redis connection failed:', err.message);
        resolve(); // Don't reject, just continue without Redis
      });
    });

    return redisClient;
  } catch (err) {
    logger.warn('Redis not available, caching disabled:', err.message);
    isConnecting = false;
    return null;
  }
};

const getRedis = () => {
  if (redisClient && redisClient.status === 'ready') {
    return redisClient;
  }
  return null;
};

const disconnectRedis = async () => {
  if (redisClient) {
    try {
      await redisClient.quit();
      logger.info('Redis disconnected gracefully');
    } catch (err) {
      logger.warn('Error disconnecting Redis:', err.message);
    }
    redisClient = null;
  }
};

// Cache wrapper with fallback
const cache = {
  async get(key) {
    const client = getRedis();
    if (!client) return null;
    try {
      const val = await client.get(key);
      return val ? JSON.parse(val) : null;
    } catch (err) {
      logger.debug('Cache get error:', err.message);
      return null;
    }
  },
  async set(key, value, ttlSeconds = 300) {
    const client = getRedis();
    if (!client) return;
    try {
      await client.setex(key, ttlSeconds, JSON.stringify(value));
    } catch (err) {
      logger.debug('Cache set error:', err.message);
    }
  },
  async del(key) {
    const client = getRedis();
    if (!client) return;
    try {
      await client.del(key);
    } catch (err) {
      logger.debug('Cache del error:', err.message);
    }
  },
  async delPattern(pattern) {
    const client = getRedis();
    if (!client) return;
    try {
      const keys = await client.keys(pattern);
      if (keys.length > 0) await client.del(...keys);
    } catch (err) {
      logger.debug('Cache delPattern error:', err.message);
    }
  },
};

module.exports = { connectRedis, getRedis, disconnectRedis, cache };
