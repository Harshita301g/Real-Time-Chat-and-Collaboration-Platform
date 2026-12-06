const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Channel = require('./models/Channel');
const Message = require('./models/Message');
const presence = require('./presence');
const { client } = require('./redis');

module.exports = function attach(httpServer) {
  const io = new Server(httpServer, { cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173' } });

  // With Redis, several server instances share rooms and events through pub/sub.
  if (client) {
    const { createAdapter } = require('@socket.io/redis-adapter');
    io.adapter(createAdapter(client, client.duplicate()));
  }

  io.use(async (socket, next) => {
    try {
      const { id } = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
      const user = await User.findById(id).select('name');
      if (!user) throw new Error('no user');
      socket.user = { id: user.id, name: user.name };
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const { id, name } = socket.user;
    socket.join('user:' + id);
    const chans = await Channel.find({ $or: [{ type: 'channel' }, { members: id }] }).select('_id');
    socket.join(chans.map((c) => 'channel:' + c.id));

    if (await presence.connect(id)) io.emit('presence', { userId: id, online: true });
    socket.emit('presence:list', await presence.online());

    socket.on('typing', ({ channelId, isTyping }) => {
      socket.to('channel:' + channelId).emit('typing', { channelId, userId: id, name, isTyping: !!isTyping });
    });

    socket.on('message:send', async ({ channelId, text, file } = {}, ack) => {
      try {
        text = String(text || '').trim().slice(0, 4000);
        file = file && String(file.url).startsWith('/uploads/')
          ? { name: String(file.name).slice(0, 200), url: file.url, mime: String(file.mime).slice(0, 100), size: Number(file.size) || 0 }
          : undefined;
        if (!text && !file) return ack?.({ error: 'Empty message' });
        const ch = await Channel.findById(channelId);
        if (!ch || (ch.type === 'dm' && !ch.members.some((m) => m.equals(id)))) return ack?.({ error: 'No access' });
        const msg = await Message.create({ channel: ch._id, sender: id, text, file });
        io.to('channel:' + channelId).emit('message:new', { ...msg.toObject(), sender: { _id: id, name } });
        ack?.({ ok: true });
      } catch (e) {
        console.error(e);
        ack?.({ error: 'Could not send the message' });
      }
    });

    socket.on('disconnect', async () => {
      if (await presence.disconnect(id)) io.emit('presence', { userId: id, online: false });
    });
  });

  return io;
};
