import { getRedis } from '../config/redis.js';

function leaderboardKey(sessionId) {
  return `game:${sessionId}:leaderboard`;
}

export async function initPlayerScore(sessionId, playerId) {
  const redis = getRedis();
  await redis.zadd(leaderboardKey(sessionId), 0, playerId);
}

export async function incrementPlayerScore(sessionId, playerId, points) {
  const redis = getRedis();
  return redis.zincrby(leaderboardKey(sessionId), points, playerId);
}

export async function getLeaderboard(sessionId, limit = 100) {
  const redis = getRedis();
  const entries = await redis.zrevrange(
    leaderboardKey(sessionId),
    0,
    limit - 1,
    'WITHSCORES'
  );

  const leaderboard = [];
  for (let i = 0; i < entries.length; i += 2) {
    leaderboard.push({
      playerId: entries[i],
      score: parseFloat(entries[i + 1]),
      rank: i / 2 + 1,
    });
  }
  return leaderboard;
}

export async function getPlayerRank(sessionId, playerId) {
  const redis = getRedis();
  const rank = await redis.zrevrank(leaderboardKey(sessionId), playerId);
  if (rank === null) return null;
  const score = await redis.zscore(leaderboardKey(sessionId), playerId);
  return { rank: rank + 1, score: parseFloat(score) };
}

export async function deleteLeaderboard(sessionId) {
  const redis = getRedis();
  await redis.del(leaderboardKey(sessionId));
}
