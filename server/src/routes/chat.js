const r = require('express').Router();
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const User = require('../models/User');
const Channel = require('../models/Channel');
const Message = require('../models/Message');
const Read = require('../models/Read');
const auth = require('../middleware/auth');
const wrap = require('../middleware/wrap');
const cache = require('../cache');

r.use(auth);

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '../../uploads'),
    filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname)),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const visible = (userId) => ({ $or: [{ type: 'channel' }, { members: userId }] });

// Replies 404 unless the channel is public or the user is one of its DM members.
async function guard(req, res) {
  const ch = await Channel.findById(req.params.id);
  if (!ch || (ch.type === 'dm' && !ch.members.some((m) => m.equals(req.userId)))) {
    res.status(404).json({ error: 'Conversation not found' });
    return null;
  }
  return ch;
}

r.get('/users', wrap(async (req, res) => {
  let users = await cache.get('users'); // cached for 30s (Redis if configured)
  if (!users) {
    users = await User.find().select('name email').sort('name').lean();
    await cache.set('users', users, 30);
  }
  res.json(users.filter((u) => String(u._id) !== req.userId));
}));

r.get('/channels', wrap(async (req, res) => {
  const me = await User.findById(req.userId).select('createdAt');
  const channels = await Channel.find(visible(req.userId)).populate('members', 'name').sort('name').lean();
  const reads = await Read.find({ user: req.userId }).lean();
  const lastRead = new Map(reads.map((x) => [String(x.channel), x.lastRead]));
  const out = await Promise.all(channels.map(async (c) => ({
    ...c,
    unread: await Message.countDocuments({
      channel: c._id,
      sender: { $ne: req.userId },
      createdAt: { $gt: lastRead.get(String(c._id)) || me.createdAt },
    }),
  })));
  res.json(out);
}));

r.post('/channels', wrap(async (req, res) => {
  const name = (req.body.name || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!name) return res.status(400).json({ error: 'Enter a channel name' });
  if (await Channel.findOne({ type: 'channel', name })) return res.status(409).json({ error: 'That channel already exists' });
  const ch = await Channel.create({ name, type: 'channel', createdBy: req.userId });
  const io = req.app.get('io');
  io.socketsJoin('channel:' + ch.id); // every connected user joins the new public channel
  io.emit('channel:new', { ...ch.toObject(), members: [], unread: 0 });
  res.status(201).json({ ...ch.toObject(), members: [], unread: 0 });
}));

r.post('/channels/dm', wrap(async (req, res) => {
  const other = req.body.userId;
  if (!other || other === req.userId) return res.status(400).json({ error: 'Pick another person' });
  if (!(await User.findById(other))) return res.status(404).json({ error: 'User not found' });
  const key = [req.userId, other].sort().join(':');
  let ch = await Channel.findOne({ dmKey: key });
  const created = !ch;
  const io = req.app.get('io');
  if (created) {
    ch = await Channel.create({ type: 'dm', dmKey: key, members: [req.userId, other] });
    io.in('user:' + req.userId).socketsJoin('channel:' + ch.id);
    io.in('user:' + other).socketsJoin('channel:' + ch.id);
  }
  await ch.populate('members', 'name');
  const payload = { ...ch.toObject(), unread: 0 };
  if (created) io.to('user:' + other).emit('channel:new', payload);
  res.json(payload);
}));

r.get('/channels/:id/messages', wrap(async (req, res) => {
  if (!(await guard(req, res))) return;
  const query = { channel: req.params.id };
  if (req.query.before) query.createdAt = { $lt: new Date(req.query.before) };
  const msgs = await Message.find(query).sort('-createdAt').limit(50).populate('sender', 'name').lean();
  res.json(msgs.reverse());
}));

r.post('/channels/:id/read', wrap(async (req, res) => {
  if (!(await guard(req, res))) return;
  await Read.updateOne({ user: req.userId, channel: req.params.id }, { lastRead: new Date() }, { upsert: true });
  res.json({ ok: true });
}));

r.get('/search', wrap(async (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const ids = (await Channel.find(visible(req.userId)).select('_id')).map((c) => c._id);
  const msgs = await Message.find({ channel: { $in: ids }, text: rx }).sort('-createdAt').limit(30).populate('sender', 'name').lean();
  res.json(msgs);
}));

r.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file received' });
  res.json({ name: req.file.originalname, url: '/uploads/' + req.file.filename, mime: req.file.mimetype, size: req.file.size });
});

module.exports = r;
