const broadcastLatencies = [];
const MAX_SAMPLES = 10000;

let activeSessions = 0;
let activePlayers = 0;

export function recordBroadcastLatency(latencyMs) {
  broadcastLatencies.push(latencyMs);
  if (broadcastLatencies.length > MAX_SAMPLES) {
    broadcastLatencies.shift();
  }
}

export function setActiveSessions(count) {
  activeSessions = count;
}

export function setActivePlayers(count) {
  activePlayers = count;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

export function getMetrics() {
  const sorted = [...broadcastLatencies].sort((a, b) => a - b);
  return {
    broadcastLatencyMs: {
      sampleCount: sorted.length,
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
    },
    activeSessions,
    activePlayers,
    timestamp: Date.now(),
  };
}
