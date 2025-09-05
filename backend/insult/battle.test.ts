import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { api } from 'encore.dev/api';
import { insultDB } from './db';
import { startBattle, submitInsult, getBattleStatus } from './battle';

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

describe('Battle System', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('startBattle', () => {
    it('should create a new battle session and generate AI insult', async () => {
      const mockSession = {
        id: 1,
        user_session: 'test-user-123',
        user_score: 0,
        ai_score: 0,
        round_number: 1,
        status: 'active',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
      };

      const mockAiInsult = "You're so slow, dial-up internet feels sorry for you.";

      // Mock database insert for battle session
      (insultDB.queryRow as any).mockResolvedValueOnce(mockSession);
      
      // Mock database insert for first round
      (insultDB.exec as any).mockResolvedValueOnce(undefined);

      // Mock OpenAI API response
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: mockAiInsult,
            },
          }],
        }),
      });

      const result = await startBattle({
        userSession: 'test-user-123',
      });

      expect(result.battleSession).toEqual({
        id: 1,
        userSession: 'test-user-123',
        userScore: 0,
        aiScore: 0,
        roundNumber: 1,
        status: 'active',
        createdAt: mockSession.created_at,
        updatedAt: mockSession.updated_at,
      });

      expect(result.aiInsult).toBe(mockAiInsult);

      // Verify database calls
      expect(insultDB.exec).toHaveBeenCalledWith(
        expect.arrayContaining([expect.stringContaining('INSERT INTO battle_rounds')]),
        1,
        1,
        mockAiInsult
      );
    });

    it('should fallback to database insult if OpenAI fails', async () => {
      const mockSession = {
        id: 1,
        user_session: 'test-user-123',
        user_score: 0,
        ai_score: 0,
        round_number: 1,
        status: 'active',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
      };

      const fallbackInsult = "Your code is so bad, even Stack Overflow gave up on you.";

      // Mock database insert for battle session
      (insultDB.queryRow as any)
        .mockResolvedValueOnce(mockSession)
        .mockResolvedValueOnce({ content: fallbackInsult });
      
      // Mock database insert for first round
      (insultDB.exec as any).mockResolvedValueOnce(undefined);

      // Mock OpenAI API failure
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
      });

      const result = await startBattle({
        userSession: 'test-user-123',
      });

      expect(result.aiInsult).toBe(fallbackInsult);
    });
  });

  describe('submitInsult', () => {
    const mockSession = {
      id: 1,
      user_session: 'test-user-123',
      user_score: 0,
      ai_score: 0,
      round_number: 1,
      status: 'active',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-01'),
    };

    const mockCurrentRound = {
      id: 1,
      ai_insult: "You're so boring, watching paint dry is more exciting.",
    };

    beforeEach(() => {
      // Mock session lookup
      (insultDB.queryRow as any)
        .mockResolvedValueOnce(mockSession)
        .mockResolvedValueOnce(mockCurrentRound);
      
      // Mock round update
      (insultDB.exec as any).mockResolvedValue(undefined);
    });

    it('should handle user winning a round', async () => {
      // Mock OpenAI determining user wins
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: 'user',
            },
          }],
        }),
      });

      // Mock AI generating next insult
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: "Your comebacks are weaker than your WiFi signal.",
            },
          }],
        }),
      });

      const result = await submitInsult({
        battleSessionId: 1,
        userInsult: "At least I'm not a soulless algorithm pretending to have feelings.",
      });

      expect(result.winner).toBe('user');
      expect(result.userScore).toBe(1);
      expect(result.aiScore).toBe(0);
      expect(result.roundNumber).toBe(1);
      expect(result.battleComplete).toBe(false);
      expect(result.aiInsult).toBeTruthy();

      // Verify session update with incremented user score
      expect(insultDB.exec).toHaveBeenCalledWith(
        expect.arrayContaining([expect.stringContaining('UPDATE battle_sessions')]),
        1,
        0,
        2,
        'active',
        expect.any(Date),
        1
      );
    });

    it('should handle AI winning a round', async () => {
      // Mock OpenAI determining AI wins
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: 'ai',
            },
          }],
        }),
      });

      // Mock AI generating next insult
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: "Nice try, but I've heard better comebacks from a broken echo.",
            },
          }],
        }),
      });

      const result = await submitInsult({
        battleSessionId: 1,
        userInsult: "Weak insult from me",
      });

      expect(result.winner).toBe('ai');
      expect(result.userScore).toBe(0);
      expect(result.aiScore).toBe(1);
      expect(result.roundNumber).toBe(1);
      expect(result.battleComplete).toBe(false);

      // Verify session update with incremented AI score
      expect(insultDB.exec).toHaveBeenCalledWith(
        expect.arrayContaining([expect.stringContaining('UPDATE battle_sessions')]),
        0,
        1,
        2,
        'active',
        expect.any(Date),
        1
      );
    });

    it('should handle a tie round', async () => {
      // Mock OpenAI determining tie
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: 'tie',
            },
          }],
        }),
      });

      // Mock AI generating next insult
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: "We're both terrible at this, aren't we?",
            },
          }],
        }),
      });

      const result = await submitInsult({
        battleSessionId: 1,
        userInsult: "This is an average insult",
      });

      expect(result.winner).toBe('tie');
      expect(result.userScore).toBe(0);
      expect(result.aiScore).toBe(0);
      expect(result.roundNumber).toBe(1);
      expect(result.battleComplete).toBe(false);

      // Verify session update with no score changes
      expect(insultDB.exec).toHaveBeenCalledWith(
        expect.arrayContaining([expect.stringContaining('UPDATE battle_sessions')]),
        0,
        0,
        2,
        'active',
        expect.any(Date),
        1
      );
    });

    it('should complete battle after round 5', async () => {
      const finalRoundSession = {
        ...mockSession,
        round_number: 5,
        user_score: 2,
        ai_score: 2,
      };

      // Mock session lookup for final round
      (insultDB.queryRow as any)
        .mockResolvedValueOnce(finalRoundSession)
        .mockResolvedValueOnce(mockCurrentRound);

      // Mock OpenAI determining user wins final round
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: 'user',
            },
          }],
        }),
      });

      const result = await submitInsult({
        battleSessionId: 1,
        userInsult: "Final devastating blow!",
      });

      expect(result.winner).toBe('user');
      expect(result.userScore).toBe(3);
      expect(result.aiScore).toBe(2);
      expect(result.roundNumber).toBe(5);
      expect(result.battleComplete).toBe(true);
      expect(result.aiInsult).toBe(''); // No next insult when battle is complete

      // Verify session marked as completed
      expect(insultDB.exec).toHaveBeenCalledWith(
        expect.arrayContaining([expect.stringContaining('UPDATE battle_sessions')]),
        3,
        2,
        6,
        'completed',
        expect.any(Date),
        1
      );

      // Verify no next round is created
      expect(insultDB.exec).toHaveBeenCalledTimes(2); // Only round update and session update
    });

    it('should default to tie if winner determination fails', async () => {
      // Mock OpenAI API failure for winner determination
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        statusText: 'Service Unavailable',
      });

      // Mock AI generating next insult
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: "Even my error handling is better than your jokes.",
            },
          }],
        }),
      });

      const result = await submitInsult({
        battleSessionId: 1,
        userInsult: "Some insult here",
      });

      expect(result.winner).toBe('tie');
      expect(result.userScore).toBe(0);
      expect(result.aiScore).toBe(0);
    });

    it('should throw error for non-existent battle session', async () => {
      // Mock no session found
      (insultDB.queryRow as any).mockResolvedValueOnce(null);

      await expect(submitInsult({
        battleSessionId: 999,
        userInsult: "This won't work",
      })).rejects.toThrow('Battle session not found or already completed');
    });

    it('should throw error for completed battle session', async () => {
      const completedSession = {
        ...mockSession,
        status: 'completed',
      };

      // Mock completed session
      (insultDB.queryRow as any).mockResolvedValueOnce(completedSession);

      await expect(submitInsult({
        battleSessionId: 1,
        userInsult: "Too late!",
      })).rejects.toThrow('Battle session not found or already completed');
    });
  });

  describe('getBattleStatus', () => {
    it('should return complete battle status with rounds', async () => {
      const mockSession = {
        id: 1,
        user_session: 'test-user-123',
        user_score: 2,
        ai_score: 1,
        round_number: 4,
        status: 'active',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
      };

      const mockRounds = [
        {
          id: 1,
          battle_session_id: 1,
          round_number: 1,
          user_insult: 'User insult 1',
          ai_insult: 'AI insult 1',
          winner: 'user',
          created_at: new Date('2024-01-01'),
        },
        {
          id: 2,
          battle_session_id: 1,
          round_number: 2,
          user_insult: 'User insult 2',
          ai_insult: 'AI insult 2',
          winner: 'ai',
          created_at: new Date('2024-01-01'),
        },
        {
          id: 3,
          battle_session_id: 1,
          round_number: 3,
          user_insult: 'User insult 3',
          ai_insult: 'AI insult 3',
          winner: 'user',
          created_at: new Date('2024-01-01'),
        },
        {
          id: 4,
          battle_session_id: 1,
          round_number: 4,
          user_insult: null,
          ai_insult: 'AI insult 4',
          winner: null,
          created_at: new Date('2024-01-01'),
        },
      ];

      (insultDB.queryRow as any).mockResolvedValueOnce(mockSession);
      (insultDB.queryAll as any).mockResolvedValueOnce(mockRounds);

      const result = await getBattleStatus({
        battleSessionId: 1,
      });

      expect(result.battleSession).toEqual({
        id: 1,
        userSession: 'test-user-123',
        userScore: 2,
        aiScore: 1,
        roundNumber: 4,
        status: 'active',
        createdAt: mockSession.created_at,
        updatedAt: mockSession.updated_at,
      });

      expect(result.rounds).toHaveLength(4);
      expect(result.rounds[0]).toEqual({
        id: 1,
        battleSessionId: 1,
        roundNumber: 1,
        userInsult: 'User insult 1',
        aiInsult: 'AI insult 1',
        winner: 'user',
        createdAt: mockRounds[0].created_at,
      });

      // Check current round (no user insult yet)
      expect(result.rounds[3]).toEqual({
        id: 4,
        battleSessionId: 1,
        roundNumber: 4,
        userInsult: undefined,
        aiInsult: 'AI insult 4',
        winner: undefined,
        createdAt: mockRounds[3].created_at,
      });
    });

    it('should throw error for non-existent battle session', async () => {
      (insultDB.queryRow as any).mockResolvedValueOnce(null);

      await expect(getBattleStatus({
        battleSessionId: 999,
      })).rejects.toThrow('Battle session not found');
    });
  });

  describe('Score Calculation Logic', () => {
    it('should correctly calculate progressive scores through multiple rounds', async () => {
      const testCases = [
        { initialUserScore: 0, initialAiScore: 0, winner: 'user', expectedUser: 1, expectedAi: 0 },
        { initialUserScore: 1, initialAiScore: 0, winner: 'ai', expectedUser: 1, expectedAi: 1 },
        { initialUserScore: 1, initialAiScore: 1, winner: 'tie', expectedUser: 1, expectedAi: 1 },
        { initialUserScore: 1, initialAiScore: 1, winner: 'user', expectedUser: 2, expectedAi: 1 },
        { initialUserScore: 2, initialAiScore: 1, winner: 'ai', expectedUser: 2, expectedAi: 2 },
      ];

      for (const testCase of testCases) {
        const mockSession = {
          id: 1,
          user_session: 'test-user-123',
          user_score: testCase.initialUserScore,
          ai_score: testCase.initialAiScore,
          round_number: 1,
          status: 'active',
          created_at: new Date('2024-01-01'),
          updated_at: new Date('2024-01-01'),
        };

        const mockCurrentRound = {
          id: 1,
          ai_insult: "Test AI insult",
        };

        (insultDB.queryRow as any)
          .mockResolvedValueOnce(mockSession)
          .mockResolvedValueOnce(mockCurrentRound);
        (insultDB.exec as any).mockResolvedValue(undefined);

        // Mock winner determination
        (global.fetch as any).mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            choices: [{
              message: {
                content: testCase.winner,
              },
            }],
          }),
        });

        // Mock next AI insult
        (global.fetch as any).mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            choices: [{
              message: {
                content: "Next AI insult",
              },
            }],
          }),
        });

        const result = await submitInsult({
          battleSessionId: 1,
          userInsult: "Test user insult",
        });

        expect(result.userScore).toBe(testCase.expectedUser);
        expect(result.aiScore).toBe(testCase.expectedAi);
        expect(result.winner).toBe(testCase.winner);

        vi.clearAllMocks();
      }
    });
  });

  describe('Round Progression Logic', () => {
    it('should correctly progress through all 5 rounds', async () => {
      for (let round = 1; round <= 5; round++) {
        const mockSession = {
          id: 1,
          user_session: 'test-user-123',
          user_score: 0,
          ai_score: 0,
          round_number: round,
          status: 'active',
          created_at: new Date('2024-01-01'),
          updated_at: new Date('2024-01-01'),
        };

        const mockCurrentRound = {
          id: round,
          ai_insult: `AI insult round ${round}`,
        };

        (insultDB.queryRow as any)
          .mockResolvedValueOnce(mockSession)
          .mockResolvedValueOnce(mockCurrentRound);
        (insultDB.exec as any).mockResolvedValue(undefined);

        // Mock winner determination
        (global.fetch as any).mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            choices: [{
              message: {
                content: 'tie',
              },
            }],
          }),
        });

        if (round < 5) {
          // Mock next AI insult for rounds 1-4
          (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
              choices: [{
                message: {
                  content: `AI insult round ${round + 1}`,
                },
              }],
            }),
          });
        }

        const result = await submitInsult({
          battleSessionId: 1,
          userInsult: `User insult round ${round}`,
        });

        expect(result.roundNumber).toBe(round);
        expect(result.battleComplete).toBe(round === 5);

        if (round < 5) {
          expect(result.aiInsult).toBeTruthy();
          // Verify next round creation
          expect(insultDB.exec).toHaveBeenCalledWith(
            expect.arrayContaining([expect.stringContaining('INSERT INTO battle_rounds')]),
            1,
            round + 1,
            expect.any(String)
          );
        } else {
          expect(result.aiInsult).toBe('');
          // Verify battle marked as completed
          expect(insultDB.exec).toHaveBeenCalledWith(
            expect.arrayContaining([expect.stringContaining('UPDATE battle_sessions')]),
            0,
            0,
            6,
            'completed',
            expect.any(Date),
            1
          );
        }

        vi.clearAllMocks();
      }
    });
  });
});
