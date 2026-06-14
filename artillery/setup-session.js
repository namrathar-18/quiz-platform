/**
 * Creates a host account, quiz, session, and starts the game via Socket.io
 * so Artillery players can immediately submit answers.
 *
 * Usage:
 *   node setup-session.js
 *   SESSION_ID=<id> npm run loadtest
 */

import { io } from 'socket.io-client';

const API = process.env.API_URL || 'http://localhost:4000';
const SOCKET = process.env.SOCKET_URL || 'http://localhost:4000';

async function request(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function socketAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    socket.emit(event, payload, (res) => {
      if (res?.ok) resolve(res);
      else reject(new Error(res?.error || `${event} failed`));
    });
  });
}

async function main() {
  const email = `loadtest-${Date.now()}@test.com`;
  const { token } = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ email, password: 'test123', displayName: 'LoadTest Host' }),
  });

  const quiz = await request('/api/quizzes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      title: 'Load Test Quiz',
      questions: [
        {
          text: 'What is 2+2?',
          options: ['3', '4', '5', '6'],
          correctIndex: 1,
          timeLimitSeconds: 60,
          points: 1000,
        },
        {
          text: 'Capital of France?',
          options: ['London', 'Paris', 'Berlin', 'Madrid'],
          correctIndex: 1,
          timeLimitSeconds: 60,
          points: 1000,
        },
        {
          text: 'Color of the sky?',
          options: ['Green', 'Blue', 'Red', 'Yellow'],
          correctIndex: 1,
          timeLimitSeconds: 60,
          points: 1000,
        },
      ],
    }),
  });

  const session = await request('/api/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ quizId: quiz._id }),
  });

  const socket = io(SOCKET, { transports: ['websocket'] });
  await new Promise((resolve, reject) => {
    socket.on('connect', resolve);
    socket.on('connect_error', reject);
    setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
  });

  await socketAck(socket, 'host:create-session', { token, sessionId: session.sessionId });

  // Add a dummy player so start-game passes the "players required" check
  const dummySocket = io(SOCKET, { transports: ['websocket'] });
  await new Promise((resolve) => dummySocket.on('connect', resolve));
  await socketAck(dummySocket, 'player:join', {
    sessionId: session.sessionId,
    nickname: 'SetupBot',
  });

  await socketAck(socket, 'host:start-game', {});

  console.log('\n=== Load Test Session Ready ===');
  console.log(`SESSION_ID=${session.sessionId}`);
  console.log(`JOIN_CODE=${session.joinCode}`);
  console.log('Game is in QUESTION state — ready for Artillery');
  console.log('\nRun load test (PowerShell):');
  console.log(`  $env:SESSION_ID="${session.sessionId}"; npm run loadtest`);
  console.log('\nCheck metrics after:');
  console.log(`  curl ${API}/api/metrics`);

  socket.disconnect();
  dummySocket.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
