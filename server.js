require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const USERS_FILE = path.join(__dirname, 'data', 'users.json');
const MESSAGES_FILE = path.join(__dirname, 'data', 'messages.json');

function readJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(file));
  } catch {
    return [];
  }
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// ---------- AUTH ENDPOINTS ----------
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  const users = readJSON(USERS_FILE);
  if (users.find(u => u.username === username)) {
    return res.status(400).json({ error: 'User already exists' });
  }
  const hashed = bcrypt.hashSync(password, 10);
  users.push({ username, password: hashed });
  writeJSON(USERS_FILE, users);
  res.json({ success: true });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.username === username);
  if (!user) return res.status(400).json({ error: 'User not found' });

  const valid = bcrypt.compareSync(password, user.password);
  if (!valid) return res.status(400).json({ error: 'Invalid password' });

  const token = jwt.sign({ username }, 'secretkey');
  res.json({ token });
});

// ---------- SOCKET.IO ----------
let onlineUsers = new Map();

io.on('connection', (socket) => {
  console.log('🟢 A user connected');

  socket.on('join', (username) => {
    onlineUsers.set(socket.id, username);
    io.emit('onlineUsers', Array.from(onlineUsers.values()));

    const messages = readJSON(MESSAGES_FILE);
    socket.emit('loadMessages', messages.slice(-20));
  });

  socket.on('chatMessage', (data) => {
    const messages = readJSON(MESSAGES_FILE);
    const msg = {
      sender: data.sender,
      receiver: data.receiver || null,
      content: data.content,
      timestamp: new Date().toISOString(),
    };
    messages.push(msg);
    writeJSON(MESSAGES_FILE, messages);

    if (data.receiver) {
      // private message
      for (let [id, user] of onlineUsers) {
        if (user === data.receiver || user === data.sender)
          io.to(id).emit('privateMessage', msg);
      }
    } else {
      io.emit('chatMessage', msg);
    }
  });

  socket.on('typing', (username) => {
    socket.broadcast.emit('typing', username);
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(socket.id);
    io.emit('onlineUsers', Array.from(onlineUsers.values()));
    console.log('🔴 User disconnected');
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
