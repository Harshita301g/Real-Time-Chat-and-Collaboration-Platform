// Tracks who is online. A user can have several tabs open, so we count connections per user.
const { client } = require('./redis');
const mem = new Map();

// Returns true when this is the user's first connection (they just came online).
exports.connect = async (id) => {
  if (client) return (await client.hincrby('presence', id, 1)) === 1;
  mem.set(id, (mem.get(id) || 0) + 1);
  return mem.get(id) === 1;
};

// Returns true when the user's last connection closed (they just went offline).
exports.disconnect = async (id) => {
  if (client) {
    const n = await client.hincrby('presence', id, -1);
    if (n <= 0) { await client.hdel('presence', id); return true; }
    return false;
  }
  const n = (mem.get(id) || 1) - 1;
  if (n <= 0) { mem.delete(id); return true; }
  mem.set(id, n);
  return false;
};

exports.online = async () => (client ? Object.keys(await client.hgetall('presence')) : [...mem.keys()]);

// Development simplification: clear stale counters left by a crashed server.
exports.reset = async () => { if (client) await client.del('presence'); };
