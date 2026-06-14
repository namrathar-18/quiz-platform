import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import Leaderboard from '../components/Leaderboard';
import { connectSocket, emitWithAck, getSocket } from '../lib/socket';
import { useAuthStore } from '../stores/authStore';
import { useGameStore } from '../stores/gameStore';

export default function HostGamePage() {
  const { sessionId } = useParams();
  const location = useLocation();
  const { token } = useAuthStore();
  const navigate = useNavigate();
  const {
    joinCode, status, players, question, questionIndex, questionStartTimestamp,
    lastScoring, leaderboard, totalQuestions, quizTitle,
    setJoinInfo, setLobby, setQuestion, setScoring, setLeaderboard, setEnded,
  } = useGameStore();

  const [connected, setConnected] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const initHost = useCallback(async () => {
    try {
      const res = await emitWithAck('host:create-session', { token, sessionId });
      setJoinInfo({
        sessionId,
        joinCode: res.joinCode || location.state?.joinCode,
        quizTitle: location.state?.quizTitle,
        role: 'host',
      });
      setLobby(res.players);
      setConnected(true);
    } catch (err) {
      alert(err.message);
      navigate('/dashboard');
    }
  }, [token, sessionId, location.state, navigate, setJoinInfo, setLobby]);

  useEffect(() => {
    const socket = connectSocket();
    initHost();

    socket.on('lobby:player-joined', (data) => setLobby(data.players));
    socket.on('lobby:player-left', (data) => {
      const current = useGameStore.getState().players;
      setLobby(current.filter((p) => p.playerId !== data.playerId));
    });
    socket.on('game:question', (data) => setQuestion(data));
    socket.on('game:scoring', (data) => setScoring(data));
    socket.on('game:leaderboard-update', (data) => setLeaderboard(data.leaderboard));
    socket.on('game:ended', (data) => setEnded(data.leaderboard));

    return () => {
      socket.off('lobby:player-joined');
      socket.off('lobby:player-left');
      socket.off('game:question');
      socket.off('game:scoring');
      socket.off('game:leaderboard-update');
      socket.off('game:ended');
    };
  }, [initHost, setLobby, setQuestion, setScoring, setLeaderboard, setEnded]);

  const handleStart = async () => {
    setActionLoading(true);
    try {
      await emitWithAck('host:start-game', {});
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleNext = async () => {
    setActionLoading(true);
    try {
      await emitWithAck('host:next-question', {});
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleEnd = async () => {
    setActionLoading(true);
    try {
      await emitWithAck('host:end-game', {});
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const code = joinCode || location.state?.joinCode;

  if (!connected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-700">
        <p className="text-white text-xl">Setting up session...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center text-white mb-6">
          <h1 className="text-3xl font-bold">{quizTitle || location.state?.quizTitle || 'Quiz Session'}</h1>
          <p className="text-6xl font-mono font-bold tracking-widest mt-2">{code}</p>
          <p className="text-brand-100 mt-1">Share this code with players</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-6">
          {status === 'LOBBY' && (
            <>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold">Lobby — {players.length} player(s)</h2>
                <button
                  onClick={handleStart}
                  disabled={actionLoading || players.length === 0}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-semibold disabled:opacity-50"
                >
                  {actionLoading ? 'Starting...' : 'Start Game'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {players.map((p) => (
                  <div key={p.playerId} className="bg-brand-50 border border-brand-200 rounded-lg p-3 text-center">
                    <span className="font-medium">{p.nickname}</span>
                  </div>
                ))}
              </div>
              {players.length === 0 && (
                <p className="text-center text-gray-400 py-8">Waiting for players to join at /join</p>
              )}
            </>
          )}

          {status === 'QUESTION' && question && (
            <>
              <div className="mb-4">
                <span className="text-sm text-gray-500">
                  Question {questionIndex + 1} / {totalQuestions}
                </span>
                <h2 className="text-2xl font-bold mt-1">{question.text}</h2>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {question.options.map((opt, i) => (
                  <div key={i} className="bg-gray-100 rounded-lg p-3 text-center font-medium">
                    {opt}
                  </div>
                ))}
              </div>
              <p className="text-center text-gray-500">Players are answering...</p>
            </>
          )}

          {status === 'SCORING' && (
            <>
              <h2 className="text-xl font-bold mb-4">
                Scoring — Question {questionIndex + 1}
              </h2>
              {lastScoring && (
                <p className="text-green-600 font-semibold mb-4">
                  Correct: {question?.options?.[lastScoring.correctIndex]}
                </p>
              )}
              <Leaderboard entries={leaderboard} />
              <div className="flex justify-center gap-3 mt-6">
                <button
                  onClick={handleNext}
                  disabled={actionLoading}
                  className="bg-brand-600 hover:bg-brand-700 text-white px-6 py-2 rounded-lg font-semibold disabled:opacity-50"
                >
                  {actionLoading ? '...' : questionIndex + 1 >= totalQuestions ? 'Show Final Results' : 'Next Question'}
                </button>
                <button
                  onClick={handleEnd}
                  disabled={actionLoading}
                  className="border border-red-300 text-red-600 px-4 py-2 rounded-lg hover:bg-red-50"
                >
                  End Game
                </button>
              </div>
            </>
          )}

          {status === 'ENDED' && (
            <div className="text-center py-6">
              <h2 className="text-3xl font-bold text-brand-700 mb-4">Final Results</h2>
              <Leaderboard entries={leaderboard} />
              <button
                onClick={() => navigate('/dashboard')}
                className="mt-6 px-6 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700"
              >
                Back to Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
