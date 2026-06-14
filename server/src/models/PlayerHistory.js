import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true },
    selectedIndex: { type: Number, required: true },
    correct: { type: Boolean, required: true },
    pointsEarned: { type: Number, default: 0 },
    responseTimeMs: { type: Number, required: true },
  },
  { _id: false }
);

const playerHistorySchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true, index: true },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GameSession',
      required: true,
    },
    nickname: { type: String, required: true },
    finalScore: { type: Number, default: 0 },
    rank: { type: Number, default: 0 },
    answers: [answerSchema],
  },
  { timestamps: true }
);

playerHistorySchema.index({ playerId: 1, sessionId: 1 }, { unique: true });

export const PlayerHistory = mongoose.model('PlayerHistory', playerHistorySchema);
