import { v4 as uuidv4 } from 'uuid';
import { GameSession } from '../models/GameSession.js';
import { Quiz } from '../models/Quiz.js';
import { PlayerHistory } from '../models/PlayerHistory.js';
import {
  initPlayerScore,
  incrementPlayerScore,
  getLeaderboard,
  deleteLeaderboard,
} from './leaderboard.js';

const STATES = {
  LOBBY: 'LOBBY',
  QUESTION: 'QUESTION',
  SCORING: 'SCORING',
  ENDED: 'ENDED',
};

const VALID_TRANSITIONS = {
  LOBBY: ['QUESTION'],
  QUESTION: ['SCORING'],
  SCORING: ['QUESTION', 'ENDED'],
  ENDED: [],
};

export class GameStateMachine {
  constructor(sessionId) {
    this.sessionId = sessionId;
    this.quiz = null;
    this.answers = new Map();
    this.questionTimer = null;
    this.socketToPlayer = new Map();
    this.playerToSocket = new Map();
    this.connectedSockets = new Set();
  }

  canTransition(from, to) {
    return VALID_TRANSITIONS[from]?.includes(to) ?? false;
  }

  async loadSession() {
    const session = await GameSession.findById(this.sessionId);
    if (!session) throw new Error('Session not found');
    if (!this.quiz) {
      this.quiz = await Quiz.findById(session.quizId);
      if (!this.quiz) throw new Error('Quiz not found');
    }
    return session;
  }

  calculatePoints(question, responseTimeMs) {
    const limitMs = question.timeLimitSeconds * 1000;
    if (responseTimeMs > limitMs) return 0;
    const ratio = Math.max(0, (limitMs - responseTimeMs) / limitMs);
    return Math.round(question.points * (0.5 + 0.5 * ratio));
  }

  getTimeRemaining(session) {
    if (!session.questionStartedAt || session.status !== STATES.QUESTION) return 0;
    const question = this.quiz.questions[session.currentQuestionIndex];
    if (!question) return 0;
    const elapsed = Date.now() - session.questionStartedAt.getTime();
    return Math.max(0, question.timeLimitSeconds * 1000 - elapsed);
  }

  formatQuestion(question, index) {
    return {
      index,
      text: question.text,
      options: question.options,
      timeLimitSeconds: question.timeLimitSeconds,
      points: question.points,
    };
  }

  async enrichLeaderboard(session, leaderboard) {
    return leaderboard.map((entry) => {
      const player = session.players.find((p) => p.playerId === entry.playerId);
      return { ...entry, nickname: player?.nickname ?? entry.playerId.slice(0, 8) };
    });
  }

  async broadcast(io, event, payload) {
    const serverTimestamp = Date.now();
    const envelope = { ...payload, serverTimestamp, _event: event };
    const emitStart = Date.now();
    io.to(this.sessionId).emit(event, envelope);
    return Date.now() - emitStart;
  }

  async transitionTo(session, newStatus) {
    if (!this.canTransition(session.status, newStatus)) {
      throw new Error(`Invalid transition: ${session.status} → ${newStatus}`);
    }
    session.status = newStatus;
    await session.save();
    return session;
  }

  async addPlayer(nickname, socketId) {
    const session = await this.loadSession();
    if (session.status !== STATES.LOBBY) {
      throw new Error('Game already started');
    }

    const playerId = uuidv4();

    session.players.push({ playerId, nickname, score: 0, joinedAt: new Date() });
    await session.save();
    await initPlayerScore(this.sessionId, playerId);

    this.socketToPlayer.set(socketId, playerId);
    this.playerToSocket.set(playerId, socketId);
    this.connectedSockets.add(socketId);

    return { session, playerId };
  }

  async reconnectPlayer(playerId, socketId) {
    const session = await this.loadSession();
    const player = session.players.find((p) => p.playerId === playerId);
    if (!player) throw new Error('Player not found in session');

    this.socketToPlayer.set(socketId, playerId);
    this.playerToSocket.set(playerId, socketId);
    this.connectedSockets.add(socketId);

    const rawLeaderboard = await getLeaderboard(this.sessionId);
    const leaderboard = await this.enrichLeaderboard(session, rawLeaderboard);
    const playerEntry = leaderboard.find((e) => e.playerId === playerId);

    const state = {
      sessionId: this.sessionId,
      status: session.status,
      playerId,
      nickname: player.nickname,
      score: playerEntry?.score ?? player.score,
      rank: playerEntry?.rank ?? null,
      currentQuestionIndex: session.currentQuestionIndex,
      players: session.players.map((p) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        score: p.score,
      })),
      leaderboard,
    };

    if (session.status === STATES.QUESTION) {
      const question = this.quiz.questions[session.currentQuestionIndex];
      state.question = this.formatQuestion(question, session.currentQuestionIndex);
      state.questionStartTimestamp = session.questionStartedAt.getTime();
      state.timeRemainingMs = this.getTimeRemaining(session);
      state.hasAnswered = this.answers.has(`${session.currentQuestionIndex}:${playerId}`);
    }

    if (session.status === STATES.SCORING) {
      const qIdx = session.currentQuestionIndex;
      const question = this.quiz.questions[qIdx];
      state.lastScoring = {
        questionIndex: qIdx,
        correctIndex: question.correctIndex,
        answers: this.getScoringSummary(qIdx),
      };
    }

    return state;
  }

  removeSocket(socketId) {
    const playerId = this.socketToPlayer.get(socketId);
    this.connectedSockets.delete(socketId);
    this.socketToPlayer.delete(socketId);
    if (playerId) this.playerToSocket.delete(playerId);
    return playerId;
  }

  getScoringSummary(questionIndex) {
    const results = [];
    for (const [key, answer] of this.answers) {
      if (!key.startsWith(`${questionIndex}:`)) continue;
      results.push(answer);
    }
    return results;
  }

  async startGame(io, recordLatency) {
    const session = await this.loadSession();
    if (session.status !== STATES.LOBBY) throw new Error('Game already started');
    if (session.players.length === 0) throw new Error('No players in lobby');

    session.currentQuestionIndex = 0;
    session.questionStartedAt = new Date();
    session.startedAt = new Date();
    await this.transitionTo(session, STATES.QUESTION);

    const question = this.quiz.questions[0];
    const latency = await this.broadcast(io, 'game:question', {
      questionIndex: 0,
      question: this.formatQuestion(question, 0),
      questionStartTimestamp: session.questionStartedAt.getTime(),
      totalQuestions: this.quiz.questions.length,
    });
    recordLatency(latency);

    this.scheduleQuestionTimeout(io, recordLatency, session);
    return session;
  }

  scheduleQuestionTimeout(io, recordLatency, session) {
    if (this.questionTimer) clearTimeout(this.questionTimer);
    const question = this.quiz.questions[session.currentQuestionIndex];
    const timeLimitMs = question.timeLimitSeconds * 1000;

    this.questionTimer = setTimeout(async () => {
      try {
        const current = await this.loadSession();
        if (current.status === STATES.QUESTION) {
          await this.endQuestion(io, recordLatency);
        }
      } catch (err) {
        console.error('Question timeout error:', err);
      }
    }, timeLimitMs + 500);
  }

  async submitAnswer(playerId, selectedIndex) {
    const session = await this.loadSession();
    if (session.status !== STATES.QUESTION) {
      throw new Error('Not accepting answers right now');
    }

    const qIdx = session.currentQuestionIndex;
    const answerKey = `${qIdx}:${playerId}`;
    if (this.answers.has(answerKey)) {
      throw new Error('Already answered this question');
    }

    const question = this.quiz.questions[qIdx];
    const responseTimeMs = Date.now() - session.questionStartedAt.getTime();
    const limitMs = question.timeLimitSeconds * 1000;

    if (responseTimeMs > limitMs) {
      throw new Error('Answer submitted after time limit');
    }

    const correct = selectedIndex === question.correctIndex;
    const pointsEarned = correct ? this.calculatePoints(question, responseTimeMs) : 0;

    const answerRecord = {
      playerId,
      questionIndex: qIdx,
      selectedIndex,
      correct,
      pointsEarned,
      responseTimeMs,
    };
    this.answers.set(answerKey, answerRecord);

    if (pointsEarned > 0) {
      await incrementPlayerScore(this.sessionId, playerId, pointsEarned);
      const player = session.players.find((p) => p.playerId === playerId);
      if (player) {
        player.score += pointsEarned;
        await session.save();
      }
    }

    const answeredCount = [...this.answers.keys()].filter((k) =>
      k.startsWith(`${qIdx}:`)
    ).length;
    if (answeredCount >= session.players.length) {
      return { allAnswered: true, answerRecord };
    }
    return { allAnswered: false, answerRecord };
  }

  async endQuestion(io, recordLatency) {
    if (this.questionTimer) {
      clearTimeout(this.questionTimer);
      this.questionTimer = null;
    }

    const session = await this.loadSession();
    if (session.status !== STATES.QUESTION) return session;

    await this.transitionTo(session, STATES.SCORING);

    const qIdx = session.currentQuestionIndex;
    const question = this.quiz.questions[qIdx];
    const leaderboard = await this.enrichLeaderboard(
      session,
      await getLeaderboard(this.sessionId)
    );

    const latency1 = await this.broadcast(io, 'game:scoring', {
      questionIndex: qIdx,
      correctIndex: question.correctIndex,
      answers: this.getScoringSummary(qIdx),
    });
    recordLatency(latency1);

    const latency2 = await this.broadcast(io, 'game:leaderboard-update', {
      leaderboard,
      questionIndex: qIdx,
    });
    recordLatency(latency2);

    return session;
  }

  async nextQuestion(io, recordLatency) {
    const session = await this.loadSession();
    if (session.status !== STATES.SCORING) {
      throw new Error('Cannot advance — not in scoring phase');
    }

    const nextIndex = session.currentQuestionIndex + 1;
    if (nextIndex >= this.quiz.questions.length) {
      return this.endGame(io, recordLatency);
    }

    session.currentQuestionIndex = nextIndex;
    session.questionStartedAt = new Date();
    await this.transitionTo(session, STATES.QUESTION);

    const question = this.quiz.questions[nextIndex];
    const latency = await this.broadcast(io, 'game:question', {
      questionIndex: nextIndex,
      question: this.formatQuestion(question, nextIndex),
      questionStartTimestamp: session.questionStartedAt.getTime(),
      totalQuestions: this.quiz.questions.length,
    });
    recordLatency(latency);

    this.scheduleQuestionTimeout(io, recordLatency, session);
    return session;
  }

  async endGame(io, recordLatency) {
    if (this.questionTimer) {
      clearTimeout(this.questionTimer);
      this.questionTimer = null;
    }

    const session = await this.loadSession();
    await this.transitionTo(session, STATES.ENDED);
    session.endedAt = new Date();
    await session.save();

    const leaderboard = await this.enrichLeaderboard(
      session,
      await getLeaderboard(this.sessionId)
    );

    for (const entry of leaderboard) {
      const player = session.players.find((p) => p.playerId === entry.playerId);
      const answers = [];
      for (const [key, ans] of this.answers) {
        if (key.endsWith(`:${entry.playerId}`)) answers.push(ans);
      }
      await PlayerHistory.findOneAndUpdate(
        { playerId: entry.playerId, sessionId: this.sessionId },
        {
          playerId: entry.playerId,
          sessionId: this.sessionId,
          nickname: player?.nickname ?? 'Unknown',
          finalScore: entry.score,
          rank: entry.rank,
          answers,
        },
        { upsert: true, new: true }
      );
    }

    const latency = await this.broadcast(io, 'game:ended', {
      leaderboard,
      totalQuestions: this.quiz.questions.length,
    });
    recordLatency(latency);

    await deleteLeaderboard(this.sessionId);
    return session;
  }

  getPresence() {
    return {
      connectedCount: this.connectedSockets.size,
      playerCount: this.playerToSocket.size,
    };
  }
}

const activeGames = new Map();

export function getOrCreateGame(sessionId) {
  if (!activeGames.has(sessionId)) {
    activeGames.set(sessionId, new GameStateMachine(sessionId));
  }
  return activeGames.get(sessionId);
}

export function removeGame(sessionId) {
  const game = activeGames.get(sessionId);
  if (game?.questionTimer) clearTimeout(game.questionTimer);
  activeGames.delete(sessionId);
}

export function getActiveGameCount() {
  return activeGames.size;
}

export function getTotalConnectedPlayers() {
  let total = 0;
  for (const game of activeGames.values()) {
    total += game.connectedSockets.size;
  }
  return total;
}

export { STATES };
