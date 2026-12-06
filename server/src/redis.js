const Redis = require('ioredis');

// Redis is optional. Without REDIS_URL the app falls back to in-memory presence and cache.
const client = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null })
  : null;
if (client) client.on('error', (e) => console.error('Redis error:', e.message));

module.exports = { client };
