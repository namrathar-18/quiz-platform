import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useGameStore = create(
  persist(
    (set) => ({
      sessionId: null,
      joinCode: null,
      playerId: null,
      nickname: null,
      role: null,
      status: 'LOBBY',
      players: [],
      question: null,
      questionIndex: -1,
      questionStartTimestamp: null,
      timeRemainingMs: 0,
      hasAnswered: false,
      lastScoring: null,
      leaderboard: [],
      myScore: 0,
      myRank: null,
      totalQuestions: 0,
      quizTitle: null,

      setJoinInfo: (info) => set(info),
      setLobby: (players) => set({ players, status: 'LOBBY' }),
      setQuestion: (data) =>
        set({
          status: 'QUESTION',
          question: data.question,
          questionIndex: data.questionIndex,
          questionStartTimestamp: data.questionStartTimestamp,
          timeRemainingMs: data.question?.timeLimitSeconds * 1000,
          hasAnswered: false,
          lastScoring: null,
          totalQuestions: data.totalQuestions,
        }),
      setScoring: (data) =>
        set({
          status: 'SCORING',
          lastScoring: data,
        }),
      setLeaderboard: (leaderboard) => set({ leaderboard }),
      setEnded: (leaderboard) => set({ status: 'ENDED', leaderboard }),
      setReconnectState: (state) => set({ ...state }),
      markAnswered: () => set({ hasAnswered: true }),
      updateMyScore: (score, rank) => set({ myScore: score, myRank: rank }),
      reset: () =>
        set({
          sessionId: null,
          joinCode: null,
          playerId: null,
          nickname: null,
          role: null,
          status: 'LOBBY',
          players: [],
          question: null,
          questionIndex: -1,
          questionStartTimestamp: null,
          timeRemainingMs: 0,
          hasAnswered: false,
          lastScoring: null,
          leaderboard: [],
          myScore: 0,
          myRank: null,
          totalQuestions: 0,
          quizTitle: null,
        }),
    }),
    {
      name: 'quiz-game',
      partialize: (state) => ({
        sessionId: state.sessionId,
        joinCode: state.joinCode,
        playerId: state.playerId,
        nickname: state.nickname,
        role: state.role,
      }),
    }
  )
);
