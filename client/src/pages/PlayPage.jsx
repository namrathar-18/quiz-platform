import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import QuestionCard from '../components/QuestionCard';
import Timer from '../components/Timer';
import Leaderboard from '../components/Leaderboard';
import { connectSocket, emitWithAck, getSocket } from '../lib/socket';
import { useGameStore } from '../stores/gameStore';

export default function PlayPage() {
  const navigate = useNavigate();
  const store = useGameStore();
  const {
    sessionId, joinCode, nickname, playerId, status, players, question,
    questionIndex, questionStartTimestamp, hasAnswered, lastScoring,
    leaderboard, myScore, totalQuestions, quizTitle,
    setLobby, setQuestion, setScoring, setLeaderboard, setEnded,
    setReconnectState, markAnswered, updateMyScore, setJoinInfo,
  } = store;

  const [selectedIndex, setSelectedIndex] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [connected, setConnected] = useState(false);

  const joinGame = useCallback(async () => {
    if (!sessionId || !nickname) {
      navigate('/join');
      return;
    }
    try {
      const res = await emitWithAck('player:join', {
        sessionId,
        nickname,
        playerId: playerId || undefined,
      });

      setJoinInfo({
        playerId: res.playerId,
        sessionId: res.sessionId,
        role: 'player',
      });

      if (res.reconnected) {
        setReconnectState({
          status: res.status,
          players: res.players,
          question: res.question,
          questionIndex: res.currentQuestionIndex,
          questionStartTimestamp: res.questionStartTimestamp,
          timeRemainingMs: res.timeRemainingMs,
          hasAnswered: res.hasAnswered,
          lastScoring: res.lastScoring,
          leaderboard: res.leaderboard,
          myScore: res.score,
          myRank: res.rank,
        });
      } else {
        setLobby(res.players);
      }
      setConnected(true);
    } catch (err) {
      alert(err.message);
      navigate('/join');
    }
  }, [sessionId, nickname, playerId, navigate, setJoinInfo, setReconnectState, setLobby]);

  useEffect(() => {
    const socket = connectSocket();
    joinGame();

    socket.on('lobby:player-joined', (data) => setLobby(data.players));
    socket.on('lobby:player-left', () => {});

    socket.on('game:question', (data) => {
      setQuestion(data);
      setSelectedIndex(null);
      setFeedback(null);
    });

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
  }, [joinGame, setLobby, setQuestion, setScoring, setLeaderboard, setEnded]);

  const handleSubmit = async (index) => {
    if (hasAnswered || submitting || status !== 'QUESTION') return;
    setSelectedIndex(index);
    setSubmitting(true);
    try {
      const res = await emitWithAck('player:submit-answer', { selectedIndex: index });
      markAnswered();
      setFeedback({
        correct: res.correct,
        points: res.pointsEarned,
      });
      const me = res.leaderboard?.find((e) => e.playerId === useGameStore.getState().playerId);
      if (me) updateMyScore(me.score, me.rank);
      if (res.leaderboard) setLeaderboard(res.leaderboard);
    } catch (err) {
      setFeedback({ error: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (!connected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-700">
        <p className="text-white text-xl">Connecting...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center text-white mb-6">
          <p className="text-sm opacity-80">{quizTitle}</p>
          <p className="font-mono text-lg tracking-widest">{joinCode}</p>
          <p className="text-2xl font-bold mt-1">{nickname}</p>
          <p className="text-brand-100">Score: {Math.round(myScore)}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-6">
          {status === 'LOBBY' && (
            <div className="text-center py-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Waiting for host...</h2>
              <p className="text-gray-500 mb-6">{players.length} player(s) in lobby</p>
              <div className="flex flex-wrap justify-center gap-2">
                {players.map((p) => (
                  <span key={p.playerId} className="bg-brand-100 text-brand-700 px-3 py-1 rounded-full text-sm">
                    {p.nickname}
                  </span>
                ))}
              </div>
            </div>
          )}

          {status === 'QUESTION' && question && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <span className="text-sm text-gray-500">
                  Question {questionIndex + 1} / {totalQuestions}
                </span>
                <Timer
                  questionStartTimestamp={questionStartTimestamp}
                  timeLimitSeconds={question.timeLimitSeconds}
                />
              </div>
              <QuestionCard
                question={question}
                selectedIndex={selectedIndex}
                onSelect={handleSubmit}
                disabled={hasAnswered || submitting}
              />
              {feedback && (
                <div className={`mt-4 p-3 rounded-lg text-center font-semibold ${
                  feedback.error ? 'bg-red-50 text-red-600' :
                  feedback.correct ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-600'
                }`}>
                  {feedback.error || (feedback.correct ? `Correct! +${feedback.points} pts` : 'Wrong answer')}
                </div>
              )}
              {hasAnswered && !feedback?.error && (
                <p className="text-center text-gray-500 mt-4">Answer submitted — waiting for others...</p>
              )}
            </div>
          )}

          {status === 'SCORING' && lastScoring && (
            <div className="text-center py-6">
              <h2 className="text-2xl font-bold mb-4">Results</h2>
              <p className="text-gray-600 mb-4">
                Correct answer:{' '}
                <span className="font-semibold text-green-600">
                  {question?.options?.[lastScoring.correctIndex] ?? `#${lastScoring.correctIndex + 1}`}
                </span>
              </p>
              <Leaderboard entries={leaderboard} />
              <p className="text-gray-400 text-sm mt-4">Waiting for next question...</p>
            </div>
          )}

          {status === 'ENDED' && (
            <div className="text-center py-6">
              <h2 className="text-3xl font-bold text-brand-700 mb-2">Game Over!</h2>
              <p className="text-gray-500 mb-6">Final Leaderboard</p>
              <Leaderboard entries={leaderboard} />
              <button
                onClick={() => navigate('/join')}
                className="mt-6 px-6 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700"
              >
                Play Again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
