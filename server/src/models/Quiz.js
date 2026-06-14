import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctIndex: { type: Number, required: true },
    timeLimitSeconds: { type: Number, required: true, min: 5, max: 120 },
    points: { type: Number, required: true, min: 100, max: 2000 },
  },
  { _id: true }
);

const quizSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    questions: {
      type: [questionSchema],
      validate: [(v) => v.length >= 1, 'Quiz must have at least one question'],
    },
  },
  { timestamps: true }
);

export const Quiz = mongoose.model('Quiz', quizSchema);
