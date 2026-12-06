const r = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');
const wrap = require('../middleware/wrap');
const cache = require('../cache');

const sign = (u) => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const pub = (u) => ({ id: u.id, name: u.name, email: u.email });

r.post('/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ error: 'Enter your name, email and a password of at least 6 characters' });
  if (await User.findOne({ email: email.toLowerCase() }))
    return res.status(409).json({ error: 'That email is already registered' });
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  await cache.del('users');
  req.app.get('io')?.emit('user:new', { _id: user.id, name: user.name, email: user.email });
  res.status(201).json({ token: sign(user), user: pub(user) });
}));

r.post('/login', wrap(async (req, res) => {
  const { email = '', password = '' } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ error: 'Email or password is incorrect' });
  res.json({ token: sign(user), user: pub(user) });
}));

r.get('/me', auth, wrap(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ error: 'Please log in again' });
  res.json(pub(user));
}));

module.exports = r;
