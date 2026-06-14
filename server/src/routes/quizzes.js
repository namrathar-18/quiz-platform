import { Router } from 'express';
import { Quiz } from '../models/Quiz.js';
import { authRequired } from '../middleware/auth.js';

const router = Router();

function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length === 0) {
    return 'questions must be a non-empty array';
  }
  for (const q of questions) {
    if (!q.text || !Array.isArray(q.options) || q.options.length < 2) {
      return 'Each question needs text and at least 2 options';
    }
    if (q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      return 'correctIndex must be a valid option index';
    }
    if (!q.timeLimitSeconds || q.timeLimitSeconds < 5 || q.timeLimitSeconds > 120) {
      return 'timeLimitSeconds must be between 5 and 120';
    }
    if (!q.points || q.points < 100) {
      return 'points must be at least 100';
    }
  }
  return null;
}

router.get('/', authRequired, async (req, res, next) => {
  try {
    const quizzes = await Quiz.find({ ownerId: req.user.id }).sort({ updatedAt: -1 });
    res.json(quizzes);
  } catch (err) {
    next(err);
  }
});

router.post('/', authRequired, async (req, res, next) => {
  try {
    const { title, questions } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ error: 'title is required' });
    }
    const qErr = validateQuestions(questions);
    if (qErr) return res.status(400).json({ error: qErr });

    const quiz = await Quiz.create({
      ownerId: req.user.id,
      title: title.trim(),
      questions,
    });
    res.status(201).json(quiz);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authRequired, async (req, res, next) => {
  try {
    const quiz = await Quiz.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

    const { title, questions } = req.body;
    if (title !== undefined) {
      if (!title?.trim()) return res.status(400).json({ error: 'title cannot be empty' });
      quiz.title = title.trim();
    }
    if (questions !== undefined) {
      const qErr = validateQuestions(questions);
      if (qErr) return res.status(400).json({ error: qErr });
      quiz.questions = questions;
    }

    await quiz.save();
    res.json(quiz);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authRequired, async (req, res, next) => {
  try {
    const result = await Quiz.deleteOne({ _id: req.params.id, ownerId: req.user.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Quiz not found' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
