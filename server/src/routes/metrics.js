import { Router } from 'express';
import { getMetrics } from '../services/metrics.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(getMetrics());
});

export default router;
