import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useGameStore } from '../stores/gameStore';

export default function JoinPage() {
  const [joinCode, setJoinCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const setJoinInfo = useGameStore((s) => s.setJoinInfo);
  const navigate = useNavigate();

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const session = await api.getSession(joinCode.toUpperCase());
      if (session.status === 'ENDED') {
        throw new Error('This game has already ended');
      }
      setJoinInfo({
        sessionId: session.sessionId,
        joinCode: session.joinCode,
        quizTitle: session.quizTitle,
        role: 'player',
        nickname: nickname.trim(),
      });
      navigate('/play');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <h1 className="text-3xl font-bold text-brand-700 mb-2">Join Game</h1>
        <p className="text-gray-500 mb-6">Enter the 6-character code from your host</p>
        {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">{error}</div>}
        <form onSubmit={handleJoin} className="space-y-4">
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Join Code (e.g. ABC123)"
            maxLength={6}
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-center text-2xl font-mono tracking-widest uppercase focus:ring-2 focus:ring-brand-500 outline-none"
            required
          />
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Your nickname"
            maxLength={20}
            className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-brand-500 outline-none"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-lg transition disabled:opacity-50"
          >
            {loading ? 'Joining...' : 'Join Lobby'}
          </button>
        </form>
        <p className="text-center text-sm text-gray-500 mt-4">
          <a href="/login" className="text-brand-600 hover:underline">
            Host a game instead →
          </a>
        </p>
      </div>
    </div>
  );
}
