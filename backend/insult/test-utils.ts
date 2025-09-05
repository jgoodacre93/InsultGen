import type { BattleSession, BattleRound } from './types';

export const createMockBattleSession = (overrides: Partial<BattleSession> = {}): BattleSession => ({
  id: 1,
  userSession: 'test-user-123',
  userScore: 0,
  aiScore: 0,
  roundNumber: 1,
  status: 'active',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});

export const createMockBattleRound = (overrides: Partial<BattleRound> = {}): BattleRound => ({
  id: 1,
  battleSessionId: 1,
  roundNumber: 1,
  aiInsult: 'Mock AI insult',
  createdAt: new Date('2024-01-01'),
  ...overrides,
});

export const mockOpenAIResponse = (content: string) => ({
  ok: true,
  json: async () => ({
    choices: [{
      message: {
        content: content.trim(),
      },
    }],
  }),
});

export const mockOpenAIError = (statusText: string = 'Bad Request') => ({
  ok: false,
  statusText,
});

export const createBattleScenario = (rounds: Array<{
  userInsult: string;
  aiInsult: string;
  winner: 'user' | 'ai' | 'tie';
}>) => {
  let userScore = 0;
  let aiScore = 0;
  
  const battleRounds: BattleRound[] = rounds.map((round, index) => {
    if (round.winner === 'user') userScore++;
    if (round.winner === 'ai') aiScore++;
    
    return createMockBattleRound({
      id: index + 1,
      roundNumber: index + 1,
      userInsult: round.userInsult,
      aiInsult: round.aiInsult,
      winner: round.winner,
    });
  });

  const session = createMockBattleSession({
    userScore,
    aiScore,
    roundNumber: rounds.length + 1,
    status: rounds.length >= 5 ? 'completed' : 'active',
  });

  return { session, rounds: battleRounds, finalUserScore: userScore, finalAiScore: aiScore };
};
