import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { insultDB } from './db';
import { startBattle, submitInsult, getBattleStatus } from './battle';
import { createMockBattleSession, createMockBattleRound, mockOpenAIResponse, createBattleScenario } from './test-utils';

// Mock the database
vi.mock('./db', () => ({
  insultDB: {
    queryRow: vi.fn(),
    queryAll: vi.fn(),
    exec: vi.fn(),
  },
}));

// Mock OpenAI secret
vi.mock('encore.dev/config', () => ({
  secret: vi.fn(() => () => 'mock-openai-key'),
}));

// Mock fetch for OpenAI API calls
global.fetch = vi.fn();

describe('Battle System Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Complete Battle Flow', () => {
    it('should handle a complete 5-round battle with various outcomes', async () => {
      const userSession = 'integration-test-user';
      
      // Round 1: User wins
      // Round 2: AI wins  
      // Round 3: Tie
      // Round 4: User wins
      // Round 5: AI wins
      // Final score: User 2, AI 2
      
      const battleScenario = createBattleScenario([
        { userInsult: 'Great user insult 1', aiInsult: 'Weak AI insult 1', winner: 'user' },
        { userInsult: 'Weak user insult 2', aiInsult: 'Great AI insult 2', winner: 'ai' },
        { userInsult: 'Average user insult 3', aiInsult: 'Average AI insult 3', winner: 'tie' },
        { userInsult: 'Excellent user insult 4', aiInsult: 'Poor AI insult 4', winner: 'user' },
        { userInsult: 'Final user insult 5', aiInsult: 'Devastating AI insult 5', winner: 'ai' },
      ]);

      // Test starting the battle
      const initialSession = createMockBattleSession({
        userSession,
        roundNumber: 1,
      });

      (insultDB.queryRow as any).mockResolvedValueOnce(initialSession);
      (insultDB.exec as any).mockResolvedValueOnce(undefined);
      (global.fetch as any).mockResolvedValueOnce(mockOpenAIResponse(battleScenario.rounds[0].aiInsult));

      const startResult = await startBattle({ userSession });
      
      expect(startResult.battleSession.userSession).toBe(userSession);
      expect(startResult.battleSession.userScore).toBe(0);
      expect(startResult.battleSession.aiScore).toBe(0);
      expect(startResult.battleSession.roundNumber).toBe(1);
      expect(startResult.aiInsult).toBe(battleScenario.rounds[0].aiInsult);

      // Simulate each round
      let currentUserScore = 0;
      let currentAiScore = 0;

      for (let i = 0; i < 5; i++) {
        const round = battleScenario.rounds[i];
        const isLastRound = i === 4;

        // Mock session state for this round
        const sessionForRound = createMockBattleSession({
          id: 1,
          userSession,
          userScore: currentUserScore,
          aiScore: currentAiScore,
          roundNumber: i + 1,
          status: 'active',
        });

        const currentRound = createMockBattleRound({
          id: i + 1,
          roundNumber: i + 1,
          aiInsult: round.aiInsult,
        });

        (insultDB.queryRow as any)
          .mockResolvedValueOnce(sessionForRound)
          .mockResolvedValueOnce(currentRound);
        
        (insultDB.exec as any).mockResolvedValue(undefined);

        // Mock winner determination
        (global.fetch as any).mockResolvedValueOnce(mockOpenAIResponse(round.winner));

        // Mock next AI insult (except for last round)
        if (!isLastRound) {
          (global.fetch as any).mockResolvedValueOnce(mockOpenAIResponse(battleScenario.rounds[i + 1].aiInsult));
        }

        const submitResult = await submitInsult({
          battleSessionId: 1,
          userInsult: round.userInsult,
        });

        // Update scores based on winner
        if (round.winner === 'user') currentUserScore++;
        if (round.winner === 'ai') currentAiScore++;

        expect(submitResult.winner).toBe(round.winner);
        expect(submitResult.userScore).toBe(currentUserScore);
        expect(submitResult.aiScore).toBe(currentAiScore);
        expect(submitResult.roundNumber).toBe(i + 1);
        expect(submitResult.battleComplete).toBe(isLastRound);

        if (isLastRound) {
          expect(submitResult.aiInsult).toBe('');
        } else {
          expect(submitResult.aiInsult).toBe(battleScenario.rounds[i + 1].aiInsult);
        }

        vi.clearAllMocks();
      }

      // Final scores should match our scenario
      expect(currentUserScore).toBe(2);
      expect(currentAiScore).toBe(2);
    });

    it('should handle user victory scenario', async () => {
      const battleScenario = createBattleScenario([
        { userInsult: 'Excellent 1', aiInsult: 'Weak 1', winner: 'user' },
        { userInsult: 'Excellent 2', aiInsult: 'Weak 2', winner: 'user' },
        { userInsult: 'Excellent 3', aiInsult: 'Weak 3', winner: 'user' },
        { userInsult: 'Average 4', aiInsult: 'Good 4', winner: 'ai' },
        { userInsult: 'Excellent 5', aiInsult: 'Weak 5', winner: 'user' },
      ]);

      expect(battleScenario.finalUserScore).toBe(4);
      expect(battleScenario.finalAiScore).toBe(1);
      expect(battleScenario.session.status).toBe('completed');
    });

    it('should handle AI victory scenario', async () => {
      const battleScenario = createBattleScenario([
        { userInsult: 'Weak 1', aiInsult: 'Excellent 1', winner: 'ai' },
        { userInsult: 'Weak 2', aiInsult: 'Excellent 2', winner: 'ai' },
        { userInsult: 'Good 3', aiInsult: 'Average 3', winner: 'user' },
        { userInsult: 'Weak 4', aiInsult: 'Excellent 4', winner: 'ai' },
        { userInsult: 'Weak 5', aiInsult: 'Excellent 5', winner: 'ai' },
      ]);

      expect(battleScenario.finalUserScore).toBe(1);
      expect(battleScenario.finalAiScore).toBe(4);
      expect(battleScenario.session.status).toBe('completed');
    });

    it('should handle perfect tie scenario', async () => {
      const battleScenario = createBattleScenario([
        { userInsult: 'Average 1', aiInsult: 'Average 1', winner: 'tie' },
        { userInsult: 'Average 2', aiInsult: 'Average 2', winner: 'tie' },
        { userInsult: 'Average 3', aiInsult: 'Average 3', winner: 'tie' },
        { userInsult: 'Average 4', aiInsult: 'Average 4', winner: 'tie' },
        { userInsult: 'Average 5', aiInsult: 'Average 5', winner: 'tie' },
      ]);

      expect(battleScenario.finalUserScore).toBe(0);
      expect(battleScenario.finalAiScore).toBe(0);
      expect(battleScenario.session.status).toBe('completed');
    });
  });

  describe('Battle State Consistency', () => {
    it('should maintain consistent state when retrieving battle status', async () => {
      const battleSession = createMockBattleSession({
        id: 1,
        userScore: 3,
        aiScore: 1,
        roundNumber: 5,
        status: 'active',
      });

      const battleRounds = [
        createMockBattleRound({ id: 1, roundNumber: 1, userInsult: 'User 1', winner: 'user' }),
        createMockBattleRound({ id: 2, roundNumber: 2, userInsult: 'User 2', winner: 'ai' }),
        createMockBattleRound({ id: 3, roundNumber: 3, userInsult: 'User 3', winner: 'user' }),
        createMockBattleRound({ id: 4, roundNumber: 4, userInsult: 'User 4', winner: 'user' }),
        createMockBattleRound({ id: 5, roundNumber: 5, userInsult: undefined, winner: undefined }),
      ];

      // Mock database calls for getBattleStatus
      (insultDB.queryRow as any).mockResolvedValueOnce({
        id: battleSession.id,
        user_session: battleSession.userSession,
        user_score: battleSession.userScore,
        ai_score: battleSession.aiScore,
        round_number: battleSession.roundNumber,
        status: battleSession.status,
        created_at: battleSession.createdAt,
        updated_at: battleSession.updatedAt,
      });

      (insultDB.queryAll as any).mockResolvedValueOnce(
        battleRounds.map(round => ({
          id: round.id,
          battle_session_id: round.battleSessionId,
          round_number: round.roundNumber,
          user_insult: round.userInsult || null,
          ai_insult: round.aiInsult,
          winner: round.winner || null,
          created_at: round.createdAt,
        }))
      );

      const result = await getBattleStatus({ battleSessionId: 1 });

      expect(result.battleSession.userScore).toBe(3);
      expect(result.battleSession.aiScore).toBe(1);
      expect(result.rounds).toHaveLength(5);

      // Verify score consistency with round winners
      const userWins = result.rounds.filter(r => r.winner === 'user').length;
      const aiWins = result.rounds.filter(r => r.winner === 'ai').length;
      
      expect(userWins).toBe(3);
      expect(aiWins).toBe(1);
      expect(result.battleSession.userScore).toBe(userWins);
      expect(result.battleSession.aiScore).toBe(aiWins);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle OpenAI failures gracefully throughout battle', async () => {
      const userSession = 'error-test-user';
      
      // Test battle start with OpenAI failure
      const initialSession = createMockBattleSession({ userSession });
      (insultDB.queryRow as any)
        .mockResolvedValueOnce(initialSession)
        .mockResolvedValueOnce({ content: 'Fallback insult from database' });
      (insultDB.exec as any).mockResolvedValueOnce(undefined);
      
      // Mock OpenAI failure
      (global.fetch as any).mockResolvedValueOnce({ ok: false, statusText: 'Service Unavailable' });

      const startResult = await startBattle({ userSession });
      expect(startResult.aiInsult).toBe('Fallback insult from database');

      // Test round submission with winner determination failure
      const sessionForRound = createMockBattleSession({
        id: 1,
        userSession,
        roundNumber: 1,
      });

      const currentRound = createMockBattleRound({
        aiInsult: 'AI insult',
      });

      (insultDB.queryRow as any)
        .mockResolvedValueOnce(sessionForRound)
        .mockResolvedValueOnce(currentRound);
      (insultDB.exec as any).mockResolvedValue(undefined);

      // Mock winner determination failure, but next insult generation success
      (global.fetch as any)
        .mockResolvedValueOnce({ ok: false, statusText: 'Service Unavailable' })
        .mockResolvedValueOnce(mockOpenAIResponse('Next AI insult'));

      const submitResult = await submitInsult({
        battleSessionId: 1,
        userInsult: 'User insult',
      });

      // Should default to tie when winner determination fails
      expect(submitResult.winner).toBe('tie');
      expect(submitResult.userScore).toBe(0);
      expect(submitResult.aiScore).toBe(0);
    });

    it('should reject operations on non-existent battles', async () => {
      (insultDB.queryRow as any).mockResolvedValue(null);

      await expect(submitInsult({
        battleSessionId: 999,
        userInsult: 'This should fail',
      })).rejects.toThrow('Battle session not found or already completed');

      await expect(getBattleStatus({
        battleSessionId: 999,
      })).rejects.toThrow('Battle session not found');
    });

    it('should reject operations on completed battles', async () => {
      const completedSession = createMockBattleSession({
        status: 'completed',
      });

      (insultDB.queryRow as any).mockResolvedValueOnce({
        id: completedSession.id,
        user_session: completedSession.userSession,
        user_score: completedSession.userScore,
        ai_score: completedSession.aiScore,
        round_number: completedSession.roundNumber,
        status: completedSession.status,
        created_at: completedSession.createdAt,
        updated_at: completedSession.updatedAt,
      });

      await expect(submitInsult({
        battleSessionId: 1,
        userInsult: 'Too late!',
      })).rejects.toThrow('Battle session not found or already completed');
    });
  });
});
