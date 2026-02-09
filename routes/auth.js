const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { logRateLimit } = require('../utils/logger');

const secret = process.env.JWT_SECRET || 'devsecret';

// Rate limiters with logging handlers
const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP/username/identifier to 5 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many password reset requests, please try again later.' },
  // keyGenerator: (req) => {
  //   // prefer per-username or phone/identifier limiting when provided
  //   if (req.body && req.body.username) return `forgot:username:${req.body.username}`;
  //   if (req.body && req.body.phone) return `forgot:phone:${req.body.phone}`;
  //   if (req.body && req.body.identifier) return `forgot:identifier:${req.body.identifier}`;
  //   return req.ip;
  // },
  handler: (req, res) => {
    const ip = req.ip;
    const identifier = req.body && (req.body.username || req.body.phone || req.body.identifier) ? (req.body.username || req.body.phone || req.body.identifier) : '-';
    logRateLimit({ route: '/api/auth/forgot-password', ip, username: identifier, message: 'Too many password reset requests' });
    res.status(429).json({ message: 'Too many password reset requests, please try again later.' });
  }
});

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit attempts to reset tokens
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again later.' },
  // keyGenerator: (req) => req.ip,
  // handler: (req, res) => {
  //   const ip = req.ip;
  //   const username = req.body && req.body.username ? req.body.username : '-';
  //   logRateLimit({ route: '/api/auth/reset-password', ip, username, message: 'Too many reset attempts' });
  //   res.status(429).json({ message: 'Too many attempts, please try again later.' });
  // }
});

// login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing credentials' });
  const user = await User.findOne({ username });
  if (!user) return res.status(400).json({ message: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(400).json({ message: 'Invalid credentials' });
  const token = jwt.sign({ id: user._id, username: user.username, role: user.role }, secret, { expiresIn: '8h' });
  res.json({ token, user: { username: user.username, role: user.role } });
});

// register (for convenience; in production restrict)
router.post('/register', async (req, res) => {
  const { username, password, role, phone } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing data' });
  const existing = await User.findOne({ username });
  if (existing) return res.status(400).json({ message: 'User exists' });
  if (phone) {
    const other = await User.findOne({ phone });
    if (other) return res.status(400).json({ message: 'Phone already in use' });
  }
  const hash = await bcrypt.hash(password, 10);
  const user = new User({ username, passwordHash: hash, role: role || 'reception', phone: phone || undefined });
  await user.save();
  res.json({ message: 'User created' });
});

// get current user
router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'Missing Authorization header' });
  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, secret);
    const user = await User.findById(payload.id).select('-passwordHash');
    res.json(user);
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
});

// change password
router.post('/change-password', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'Missing Authorization header' });
  const token = authHeader.split(' ')[1];
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Missing passwords' });
  try {
    const payload = jwt.verify(token, secret);
    const user = await User.findById(payload.id);
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) return res.status(400).json({ message: 'Current password incorrect' });
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    res.json({ message: 'Password changed' });
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
});

// forgot password - generates a one-hour token and logs reset link to server console (demo)
router.post('/forgot-password', forgotLimiter, async (req, res) => {
  const { username, phone, identifier } = req.body;
  if (!username && !phone && !identifier) return res.status(400).json({ message: 'Missing username or phone' });
  let user = null;
  if (username) user = await User.findOne({ username });
  if (!user && phone) user = await User.findOne({ phone });
  if (!user && identifier) user = await User.findOne({ $or: [{ username: identifier }, { phone: identifier }] });
  if (!user) {
    // do not expose whether user exists
    console.log('Password reset requested for non-existing identifier:', username || phone || identifier);
    return res.json({ message: 'If the account exists, a reset link has been issued.' });
  }
  const token = require('crypto').randomBytes(24).toString('hex');
  user.resetToken = token;
  user.resetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
  await user.save();
  const url = `http://localhost:${process.env.PORT || 4000}/reset.html?token=${token}`;
  console.log(`Password reset for ${user.username} (identifier). Reset link: ${url}`);
  res.json({ message: 'If the account exists, a reset link has been issued.' });
});

// reset password using token
router.post('/reset-password', resetLimiter, async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) return res.status(400).json({ message: 'Missing data' });
  const user = await User.findOne({ resetToken: token, resetExpires: { $gt: Date.now() } });
  if (!user) return res.status(400).json({ message: 'Invalid or expired token' });
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetToken = undefined;
  user.resetExpires = undefined;
  await user.save();
  res.json({ message: 'Password reset successful' });
});

module.exports = router;
