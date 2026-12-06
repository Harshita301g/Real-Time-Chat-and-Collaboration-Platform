const { Schema, model } = require('mongoose');

// type "channel" = public channel (everyone can read it); type "dm" = private chat between two users.
module.exports = model('Channel', new Schema({
  name: { type: String, trim: true },
  type: { type: String, enum: ['channel', 'dm'], default: 'channel' },
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  dmKey: { type: String, unique: true, sparse: true }, // "idA:idB" sorted, prevents duplicate DMs
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
