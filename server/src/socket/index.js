import { Server } from 'socket.io';
import { registerSocketHandlers } from './handlers.js';

export function initSocketIO(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 5000,
    maxHttpBufferSize: 1e6,
    transports: ['websocket', 'polling'],
  });

  registerSocketHandlers(io);
  return io;
}
