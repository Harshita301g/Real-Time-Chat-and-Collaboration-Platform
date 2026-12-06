const { Schema, model } = require('mongoose');

// Remembers when each user last read each channel. Unread count = messages newer than lastRead.
const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  channel: { type: Schema.Types.ObjectId, ref: 'Channel', required: true },
  lastRead: { type: Date, default: Date.now },
});
schema.index({ user: 1, channel: 1 }, { unique: true });

module.exports = model('Read', schema);
