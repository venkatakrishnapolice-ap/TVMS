require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const authRoutes = require('./routes/auth');
const visitorRoutes = require('./routes/visitors');
const templateRoutes = require('./routes/template');
const { authMiddleware } = require('./middleware/auth');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/visitors', visitorRoutes);
app.use('/api/template', templateRoutes);

const PORT = process.env.PORT || 4000;
const MONGO = process.env.MONGO_URI || 'mongodb://localhost:27017/visitorsdb';

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// very small token auth for sockets
io.use((socket, next) => {
  const token = socket.handshake.auth && socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication error'));
  try {
    const jwt = require('jsonwebtoken');
    const secret = process.env.JWT_SECRET || 'devsecret';
    const payload = jwt.verify(token, secret);
    socket.user = payload; // { id, username, role }
    next();
  } catch (err) {
    next(new Error('Authentication error'));
  }
});

const online = new Map(); // socket.id -> {id, username, role}

io.on('connection', (socket) => {
  const u = socket.user;
  online.set(socket.id, { id: u.id, username: u.username, role: u.role });
  // broadcast updated user list
  io.emit('online:update', Array.from(online.values()));

  socket.on('disconnect', () => {
    online.delete(socket.id);
    io.emit('online:update', Array.from(online.values()));
  });
});

mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log('Connected to MongoDB');
    server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('DB connection error', err);
    process.exit(1);
  });
