import { Router } from 'express';
import { GameSession } from '../models/GameSession.js';
import { Quiz } from '../models/Quiz.js';
import { authRequired } from '../middleware/auth.js';
import { generateJoinCode } from '../utils/joinCode.js';

const router = Router();

async function createUniqueJoinCode() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const joinCode = generateJoinCode();
    const exists = await GameSession.exists({ joinCode });
    if (!exists) return joinCode;
  }
  throw new Error('Failed to generate unique join code');
}

router.post('/', authRequired, async (req, res, next) => {
  try {
    const { quizId } = req.body;
    if (!quizId) return res.status(400).json({ error: 'quizId is required' });

    const quiz = await Quiz.findOne({ _id: quizId, ownerId: req.user.id });
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

    const joinCode = await createUniqueJoinCode();
    const session = await GameSession.create({
      quizId: quiz._id,
      hostId: req.user.id,
      joinCode,
      status: 'LOBBY',
      currentQuestionIndex: -1,
      players: [],
    });

    res.status(201).json({
      sessionId: session._id,
      joinCode: session.joinCode,
      status: session.status,
      quizTitle: quiz.title,
      questionCount: quiz.questions.length,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:joinCode', async (req, res, next) => {
  try {
    const joinCode = req.params.joinCode.toUpperCase();
    const session = await GameSession.findOne({ joinCode }).populate('quizId', 'title');
    if (!session) return res.status(404).json({ error: 'Session not found' });

    res.json({
      sessionId: session._id,
      joinCode: session.joinCode,
      status: session.status,
      quizTitle: session.quizId?.title,
      playerCount: session.players.length,
      currentQuestionIndex: session.currentQuestionIndex,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
