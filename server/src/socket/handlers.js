import jwt from 'jsonwebtoken';
import { GameSession } from '../models/GameSession.js';
import {
  getOrCreateGame,
  removeGame,
  getActiveGameCount,
  getTotalConnectedPlayers,
} from '../services/gameStateMachine.js';
import {
  recordBroadcastLatency,
  setActiveSessions,
  setActivePlayers,
} from '../services/metrics.js';

function updateMetrics() {
  setActiveSessions(getActiveGameCount());
  setActivePlayers(getTotalConnectedPlayers());
}

function recordLatency(ms) {
  recordBroadcastLatency(ms);
}

export function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    socket.on('host:create-session', async (payload, ack) => {
      try {
        const token = payload?.token;
        if (!token) throw new Error('Authentication required');

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const { sessionId } = payload;
        if (!sessionId) throw new Error('sessionId is required');

        const session = await GameSession.findOne({
          _id: sessionId,
          hostId: decoded.sub,
        });
        if (!session) throw new Error('Session not found or unauthorized');

        const game = getOrCreateGame(sessionId);
        await game.loadSession();

        socket.join(sessionId);
        socket.data.role = 'host';
        socket.data.sessionId = sessionId;
        socket.data.userId = decoded.sub;

        updateMetrics();
        ack?.({
          ok: true,
          sessionId,
          joinCode: session.joinCode,
          status: session.status,
          players: session.players,
        });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('host:start-game', async (_payload, ack) => {
      try {
        if (socket.data.role !== 'host') throw new Error('Unauthorized');
        const game = getOrCreateGame(socket.data.sessionId);
        const session = await game.startGame(io, recordLatency);
        updateMetrics();
        ack?.({ ok: true, status: session.status });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('host:next-question', async (_payload, ack) => {
      try {
        if (socket.data.role !== 'host') throw new Error('Unauthorized');
        const game = getOrCreateGame(socket.data.sessionId);
        const session = await game.nextQuestion(io, recordLatency);
        updateMetrics();
        ack?.({ ok: true, status: session.status });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('host:end-game', async (_payload, ack) => {
      try {
        if (socket.data.role !== 'host') throw new Error('Unauthorized');
        const game = getOrCreateGame(socket.data.sessionId);
        const session = await game.endGame(io, recordLatency);
        removeGame(socket.data.sessionId);
        updateMetrics();
        ack?.({ ok: true, status: session.status });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('player:join', async (payload, ack) => {
      try {
        const { sessionId, nickname, playerId: existingPlayerId } = payload;
        if (!sessionId || !nickname?.trim()) {
          throw new Error('sessionId and nickname are required');
        }

        const game = getOrCreateGame(sessionId);
        socket.join(sessionId);
        socket.data.role = 'player';
        socket.data.sessionId = sessionId;

        if (existingPlayerId) {
          const state = await game.reconnectPlayer(existingPlayerId, socket.id);
          socket.data.playerId = existingPlayerId;
          updateMetrics();
          ack?.({ ok: true, reconnected: true, ...state });
          return;
        }

        const { session, playerId } = await game.addPlayer(nickname.trim(), socket.id);
        socket.data.playerId = playerId;

        const joinPayload = {
          playerId,
          nickname: nickname.trim(),
          players: session.players.map((p) => ({
            playerId: p.playerId,
            nickname: p.nickname,
            score: p.score,
          })),
        };

        const emitStart = Date.now();
        socket.to(sessionId).emit('lobby:player-joined', {
          ...joinPayload,
          serverTimestamp: Date.now(),
        });
        recordLatency(Date.now() - emitStart);

        updateMetrics();
        ack?.({
          ok: true,
          reconnected: false,
          playerId,
          sessionId,
          status: session.status,
          players: joinPayload.players,
        });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('player:submit-answer', async (payload, ack) => {
      try {
        if (socket.data.role !== 'player') throw new Error('Unauthorized');
        const { selectedIndex } = payload;
        if (selectedIndex === undefined || selectedIndex === null) {
          throw new Error('selectedIndex is required');
        }

        const game = getOrCreateGame(socket.data.sessionId);
        const result = await game.submitAnswer(socket.data.playerId, selectedIndex);

        if (result.allAnswered) {
          await game.endQuestion(io, recordLatency);
        }

        const session = await GameSession.findById(socket.data.sessionId);
        const raw = await import('../services/leaderboard.js').then((m) =>
          m.getLeaderboard(socket.data.sessionId)
        );
        const leaderboard = raw.map((entry) => {
          const player = session?.players.find((p) => p.playerId === entry.playerId);
          return { ...entry, nickname: player?.nickname ?? entry.playerId.slice(0, 8) };
        });

        ack?.({
          ok: true,
          correct: result.answerRecord.correct,
          pointsEarned: result.answerRecord.pointsEarned,
          responseTimeMs: result.answerRecord.responseTimeMs,
          leaderboard,
        });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', async () => {
      const { sessionId, role, playerId } = socket.data;
      if (!sessionId) return;

      const game = getOrCreateGame(sessionId);
      const disconnectedPlayerId = game.removeSocket(socket.id);

      if (role === 'player' && disconnectedPlayerId) {
        const session = await GameSession.findById(sessionId);
        const player = session?.players.find((p) => p.playerId === disconnectedPlayerId);
        if (player) {
          const emitStart = Date.now();
          socket.to(sessionId).emit('lobby:player-left', {
            playerId: disconnectedPlayerId,
            nickname: player.nickname,
            serverTimestamp: Date.now(),
          });
          recordLatency(Date.now() - emitStart);
        }
      }

      updateMetrics();
    });
  });
}
