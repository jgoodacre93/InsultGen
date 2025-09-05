import { api, APIError } from "encore.dev/api";
import { insultDB } from "./db";
import { generateBattleInsult, determineInsultWinner } from "./openai-client";
import type { BattleSession, BattleRound } from "./types";

interface StartBattleRequest {
  userSession: string;
}

interface StartBattleResponse {
  battleSession: BattleSession;
  aiInsult: string;
}

interface SubmitInsultRequest {
  battleSessionId: number;
  userInsult: string;
}

interface SubmitInsultResponse {
  winner: "user" | "ai" | "tie";
  aiInsult: string;
  userScore: number;
  aiScore: number;
  roundNumber: number;
  battleComplete: boolean;
}

interface GetBattleStatusRequest {
  battleSessionId: number;
}

interface GetBattleStatusResponse {
  battleSession: BattleSession;
  rounds: BattleRound[];
}

// Starts a new insult battle between the user and AI.
export const startBattle = api<StartBattleRequest, StartBattleResponse>(
  { expose: true, method: "POST", path: "/insults/battle/start" },
  async (req) => {
    // Create new battle session
    const sessionRow = await insultDB.queryRow<{
      id: number;
      user_session: string;
      user_score: number;
      ai_score: number;
      round_number: number;
      status: string;
      created_at: Date;
      updated_at: Date;
    }>`
      INSERT INTO battle_sessions (user_session)
      VALUES (${req.userSession})
      RETURNING *
    `;

    if (!sessionRow) {
      throw APIError.internal("Failed to create battle session");
    }

    // Generate AI's first insult with retry logic
    let aiInsult: string;
    try {
      aiInsult = await generateBattleInsult();
    } catch (error) {
      console.error("Failed to generate initial AI insult, using fallback:", error);
      // Fallback to a random insult from database
      const fallbackRow = await insultDB.queryRow<{ content: string }>`
        SELECT content FROM insults WHERE category = 'yo_mama' OR tone = 'witty' ORDER BY RANDOM() LIMIT 1
      `;
      aiInsult = fallbackRow?.content || "You're so unremarkable, even autocorrect ignores you.";
    }

    // Create first round
    await insultDB.exec`
      INSERT INTO battle_rounds (battle_session_id, round_number, ai_insult)
      VALUES (${sessionRow.id}, 1, ${aiInsult})
    `;

    return {
      battleSession: {
        id: sessionRow.id,
        userSession: sessionRow.user_session,
        userScore: sessionRow.user_score,
        aiScore: sessionRow.ai_score,
        roundNumber: sessionRow.round_number,
        status: sessionRow.status as "active" | "completed",
        createdAt: sessionRow.created_at,
        updatedAt: sessionRow.updated_at,
      },
      aiInsult,
    };
  }
);

// Submits a user's insult and determines the winner of the round.
export const submitInsult = api<SubmitInsultRequest, SubmitInsultResponse>(
  { expose: true, method: "POST", path: "/insults/battle/submit" },
  async (req) => {
    // Get current battle session
    const sessionRow = await insultDB.queryRow<{
      id: number;
      user_session: string;
      user_score: number;
      ai_score: number;
      round_number: number;
      status: string;
      created_at: Date;
      updated_at: Date;
    }>`
      SELECT * FROM battle_sessions WHERE id = ${req.battleSessionId} AND status = 'active'
    `;

    if (!sessionRow) {
      throw APIError.notFound("Battle session not found or already completed");
    }

    // Get current round
    const currentRound = await insultDB.queryRow<{
      id: number;
      ai_insult: string;
    }>`
      SELECT id, ai_insult FROM battle_rounds
      WHERE battle_session_id = ${req.battleSessionId} AND round_number = ${sessionRow.round_number}
    `;

    if (!currentRound) {
      throw APIError.notFound("Current round not found");
    }

    // Determine winner using AI with retry logic
    const winner = await determineInsultWinner(req.userInsult, currentRound.ai_insult);

    // Update current round with user insult and winner
    await insultDB.exec`
      UPDATE battle_rounds
      SET user_insult = ${req.userInsult}, winner = ${winner}
      WHERE id = ${currentRound.id}
    `;

    // Update scores
    let newUserScore = sessionRow.user_score;
    let newAiScore = sessionRow.ai_score;

    if (winner === "user") {
      newUserScore++;
    } else if (winner === "ai") {
      newAiScore++;
    }

    const nextRound = sessionRow.round_number + 1;
    const battleComplete = nextRound > 5; // Battle lasts 5 rounds
    const status = battleComplete ? "completed" : "active";

    // Update battle session
    await insultDB.exec`
      UPDATE battle_sessions
      SET user_score = ${newUserScore}, ai_score = ${newAiScore}, 
          round_number = ${nextRound}, status = ${status}, updated_at = NOW()
      WHERE id = ${req.battleSessionId}
    `;

    let aiInsult = "";
    
    // Generate next round if battle continues
    if (!battleComplete) {
      try {
        aiInsult = await generateBattleInsult();
      } catch (error) {
        console.error("Failed to generate next AI insult, using fallback:", error);
        // Fallback to a random insult from database
        const fallbackRow = await insultDB.queryRow<{ content: string }>`
          SELECT content FROM insults WHERE category = 'yo_mama' OR tone = 'witty' ORDER BY RANDOM() LIMIT 1
        `;
        aiInsult = fallbackRow?.content || "You're so unremarkable, even autocorrect ignores you.";
      }
      
      await insultDB.exec`
        INSERT INTO battle_rounds (battle_session_id, round_number, ai_insult)
        VALUES (${req.battleSessionId}, ${nextRound}, ${aiInsult})
      `;
    }

    return {
      winner,
      aiInsult,
      userScore: newUserScore,
      aiScore: newAiScore,
      roundNumber: sessionRow.round_number,
      battleComplete,
    };
  }
);

// Retrieves the current status of a battle session.
export const getBattleStatus = api<GetBattleStatusRequest, GetBattleStatusResponse>(
  { expose: true, method: "GET", path: "/insults/battle/:battleSessionId" },
  async (req) => {
    const sessionRow = await insultDB.queryRow<{
      id: number;
      user_session: string;
      user_score: number;
      ai_score: number;
      round_number: number;
      status: string;
      created_at: Date;
      updated_at: Date;
    }>`
      SELECT * FROM battle_sessions WHERE id = ${req.battleSessionId}
    `;

    if (!sessionRow) {
      throw APIError.notFound("Battle session not found");
    }

    const roundRows = await insultDB.queryAll<{
      id: number;
      battle_session_id: number;
      round_number: number;
      user_insult: string | null;
      ai_insult: string;
      winner: string | null;
      created_at: Date;
    }>`
      SELECT * FROM battle_rounds
      WHERE battle_session_id = ${req.battleSessionId}
      ORDER BY round_number
    `;

    return {
      battleSession: {
        id: sessionRow.id,
        userSession: sessionRow.user_session,
        userScore: sessionRow.user_score,
        aiScore: sessionRow.ai_score,
        roundNumber: sessionRow.round_number,
        status: sessionRow.status as "active" | "completed",
        createdAt: sessionRow.created_at,
        updatedAt: sessionRow.updated_at,
      },
      rounds: roundRows.map(row => ({
        id: row.id,
        battleSessionId: row.battle_session_id,
        roundNumber: row.round_number,
        userInsult: row.user_insult || undefined,
        aiInsult: row.ai_insult,
        winner: row.winner as "user" | "ai" | "tie" | undefined,
        createdAt: row.created_at,
      })),
    };
  }
);
