// Tiny cache: Redis when available, otherwise an in-memory map with expiry.
const { client } = require('./redis');
const mem = new Map();

exports.get = async (key) => {
  if (client) { const v = await client.get(key); return v ? JSON.parse(v) : null; }
  const e = mem.get(key);
  return e && e.exp > Date.now() ? e.value : null;
};
exports.set = async (key, value, ttl = 30) => {
  if (client) return client.set(key, JSON.stringify(value), 'EX', ttl);
  mem.set(key, { value, exp: Date.now() + ttl * 1000 });
};
exports.del = async (key) => (client ? client.del(key) : mem.delete(key));
