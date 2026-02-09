const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin','reception','staff'], default: 'reception' },
  // optional phone used for SMS-based reset (unique when present)
  phone: { type: String, unique: true, sparse: true },
  // password reset token & expiration (for "forgot password")
  resetToken: { type: String },
  resetExpires: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
