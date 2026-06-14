import { useEffect, useState } from 'react';

export default function Timer({ questionStartTimestamp, timeLimitSeconds, onExpire }) {
  const [remaining, setRemaining] = useState(timeLimitSeconds);

  useEffect(() => {
    if (!questionStartTimestamp || !timeLimitSeconds) return;

    const tick = () => {
      const elapsed = Date.now() - questionStartTimestamp;
      const left = Math.max(0, timeLimitSeconds - elapsed / 1000);
      setRemaining(left);
      if (left <= 0) onExpire?.();
    };

    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [questionStartTimestamp, timeLimitSeconds, onExpire]);

  const pct = (remaining / timeLimitSeconds) * 100;
  const urgent = remaining <= 5;

  return (
    <div className="w-full">
      <div className="flex justify-between text-sm font-medium mb-1">
        <span className={urgent ? 'text-red-500' : 'text-gray-600'}>Time</span>
        <span className={urgent ? 'text-red-500 font-bold' : 'text-gray-800'}>
          {Math.ceil(remaining)}s
        </span>
      </div>
      <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-100 rounded-full ${
            urgent ? 'bg-red-500' : 'bg-brand-500'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
