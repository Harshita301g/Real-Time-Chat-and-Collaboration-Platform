const { Schema, model } = require('mongoose');

const schema = new Schema({
  channel: { type: Schema.Types.ObjectId, ref: 'Channel', required: true },
  sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, default: '', maxlength: 4000 },
  file: { name: String, url: String, mime: String, size: Number },
}, { timestamps: true });
schema.index({ channel: 1, createdAt: -1 });

module.exports = model('Message', schema);
