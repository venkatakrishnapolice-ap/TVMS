require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Visitor = require('./models/Visitor');

const MONGO = process.env.MONGO_URI || 'mongodb://localhost:27017/visitorsdb';

async function run() {
  await mongoose.connect(MONGO);
  console.log('Connected to DB');
  const adminExists = await User.findOne({ username: 'admin' });
  if (!adminExists) {
    const pw = require('crypto').randomBytes(6).toString('base64url');
    const hash = await bcrypt.hash(pw, 10);
    await User.create({ username: 'admin', passwordHash: hash, role: 'admin', phone: '555000100' });
    console.log(`Created admin with password: ${pw} and phone: 555000100`);
  }
  const receptionExists = await User.findOne({ username: 'reception' });
  if (!receptionExists) {
    const pw = require('crypto').randomBytes(6).toString('base64url');
    const hash = await bcrypt.hash(pw, 10);
    await User.create({ username: 'reception', passwordHash: hash, role: 'reception', phone: '555000101' });
    console.log(`Created reception with password: ${pw} and phone: 555000101`);
  }
  // seed sample visitors
  const count = await Visitor.countDocuments();
  if (count === 0) {
    await Visitor.create([{ name: 'John Doe', phone: '555-0100', idNo: 'ID100', purpose: 'Meeting', department: 'HR' },
      { name: 'Jane Smith', phone: '555-0200', idNo: 'ID101', purpose: 'Delivery', department: 'Logistics' }]);
    console.log('Sample visitors created');
  }
  mongoose.disconnect();
}

run().catch(err => console.error(err));