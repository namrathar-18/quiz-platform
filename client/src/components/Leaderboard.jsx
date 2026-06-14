import { useGameStore } from '../stores/gameStore';

export default function Leaderboard({ entries, compact = false }) {
  const playerId = useGameStore((s) => s.playerId);

  if (!entries?.length) {
    return <p className="text-gray-500 text-sm">No scores yet</p>;
  }

  return (
    <div className={`space-y-1 ${compact ? '' : 'mt-4'}`}>
      {entries.slice(0, compact ? 5 : 10).map((entry) => (
        <div
          key={entry.playerId}
          className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm ${
            entry.playerId === playerId
              ? 'bg-brand-100 border border-brand-300 font-semibold'
              : 'bg-gray-50'
          }`}
        >
          <span>
            <span className="text-gray-400 w-6 inline-block">#{entry.rank}</span>{' '}
            {entry.nickname || entry.playerId?.slice(0, 8)}
          </span>
          <span className="font-bold text-brand-600">{Math.round(entry.score)}</span>
        </div>
      ))}
    </div>
  );
}
