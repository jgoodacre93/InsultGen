import { api, APIError } from "encore.dev/api";
import { secret } from "encore.dev/config";
import { insultDB } from "./db";
import type { BattleSession, BattleRound } from "./types";

const openAIKey = secret("OpenAIKey");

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

    // Generate AI's first insult
    const aiInsult = await generateBattleInsult();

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

    // Determine winner using AI
    const winner = await determineWinner(req.userInsult, currentRound.ai_insult);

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
      aiInsult = await generateBattleInsult();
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

async function generateBattleInsult(): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${openAIKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are participating in a friendly insult battle. Create a witty, clever insult that's humorous but not genuinely hurtful. You can use yo mama jokes, clever wordplay, or creative roasts. Keep it playful and entertaining. Return only the insult text, nothing else."
        },
        {
          role: "user",
          content: "Generate a witty insult for an insult battle"
        }
      ],
      max_tokens: 100,
      temperature: 0.9,
    }),
  });

  if (!response.ok) {
    // Fallback to a random insult from database
    const fallbackRow = await insultDB.queryRow<{ content: string }>`
      SELECT content FROM insults WHERE category = 'yo_mama' OR tone = 'witty' ORDER BY RANDOM() LIMIT 1
    `;
    return fallbackRow?.content || "You're so unremarkable, even autocorrect ignores you.";
  }

  const data = await response.json();
  return data.choices[0]?.message?.content?.trim() || "You're so unremarkable, even autocorrect ignores you.";
}

async function determineWinner(userInsult: string, aiInsult: string): Promise<"user" | "ai" | "tie"> {
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openAIKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a judge in a friendly insult battle. Compare two insults and determine which one is funnier, more creative, and more clever. Consider wit, originality, wordplay, and humor. Respond with only 'user', 'ai', or 'tie'."
          },
          {
            role: "user",
            content: `Judge these two insults:\n\nUser: "${userInsult}"\nAI: "${aiInsult}"\n\nWhich is better?`
          }
        ],
        max_tokens: 10,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      return "tie"; // Default to tie if AI fails
    }

    const data = await response.json();
    const result = data.choices[0]?.message?.content?.trim().toLowerCase();
    
    if (result === "user" || result === "ai" || result === "tie") {
      return result as "user" | "ai" | "tie";
    }
    
    return "tie"; // Default to tie if response is unexpected
  } catch (error) {
    return "tie"; // Default to tie on error
  }
}
