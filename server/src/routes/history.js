import { Router } from 'express';
import { PlayerHistory } from '../models/PlayerHistory.js';

const router = Router();

router.get('/me', async (req, res, next) => {
  try {
    const playerId = req.query.playerId;
    if (!playerId) {
      return res.status(400).json({ error: 'playerId query parameter is required' });
    }

    const history = await PlayerHistory.find({ playerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('sessionId', 'joinCode endedAt');

    res.json(history);
  } catch (err) {
    next(err);
  }
});

export default router;
