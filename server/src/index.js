require('dotenv').config();
const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const uploads = path.join(__dirname, '../uploads');
fs.mkdirSync(uploads, { recursive: true });

const app = express();
const server = http.createServer(app);
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

// Only images display inline; every other upload is downloaded, never executed in the browser.
app.use('/uploads', express.static(uploads, {
  setHeaders: (res, file) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!/\.(png|jpe?g|gif|webp)$/i.test(file)) res.setHeader('Content-Disposition', 'attachment');
  },
}));
app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/chat'));

app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Files can be up to 10 MB' });
  if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

async function start() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chatapp');
  const Channel = require('./models/Channel');
  if (!(await Channel.findOne({ type: 'channel' }))) await Channel.create({ name: 'general', type: 'channel' });
  await require('./presence').reset();
  app.set('io', require('./socket')(server));
  const port = process.env.PORT || 5000;
  server.listen(port, () => console.log(`API and sockets running on http://localhost:${port}`));
}
start().catch((e) => {
  console.error('Startup failed (is MongoDB running?):', e.message);
  process.exit(1);
});
