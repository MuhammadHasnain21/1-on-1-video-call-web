// server.js
const express = require('express');
const http = require('http');
const path = require('path');
const { v4: uuidV4 } = require('uuid');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PUBLIC_DIR = path.join(__dirname, 'public');
app.use(express.static(PUBLIC_DIR));

// root -> redirect to a random room
app.get('/', (req, res) => {
  res.redirect(`/room/${uuidV4().slice(0,9)}`);
});

// serve index for /room/:id so friend can open that path directly
app.get('/room/:roomId', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// --- SOCKET.IO signaling logic ---
io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);

  socket.on('join', (roomId) => {
    if (!roomId) return;
    console.log(`${socket.id} joining room ${roomId}`);

    const room = io.sockets.adapter.rooms.get(roomId);
    const numClients = room ? room.size : 0;
    console.log('Room', roomId, 'size ->', numClients);

    if (numClients >= 2) {
      socket.emit('room_full');
      return;
    }

    socket.join(roomId);

    if (numClients === 0) {
      socket.emit('created', roomId);
    } else if (numClients === 1) {
      socket.emit('joined', roomId);
      socket.to(roomId).emit('ready');
    }
  });

  socket.on('offer', (roomId, offer) => {
    socket.to(roomId).emit('offer', offer);
  });

  socket.on('answer', (roomId, answer) => {
    socket.to(roomId).emit('answer', answer);
  });

  socket.on('ice-candidate', (roomId, candidate) => {
    socket.to(roomId).emit('ice-candidate', candidate);
  });

  socket.on('disconnecting', () => {
    for (const room of socket.rooms) {
      if (room === socket.id) continue;
      socket.to(room).emit('peer_left');
    }
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);
  });
});

// start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
