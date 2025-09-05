import { api } from "encore.dev/api";
import { generateCustomInsult } from "./openai-client";
import type { InsultTone, Insult } from "./types";
import { insultDB } from "./db";

interface GenerateInsultRequest {
  target?: string;
  tone: InsultTone;
  topic?: string;
}

interface GenerateInsultResponse {
  insult: Insult;
}

// Generates a custom insult using AI based on user input and saves it to the database.
export const generate = api<GenerateInsultRequest, GenerateInsultResponse>(
  { expose: true, method: "POST", path: "/insults/generate" },
  async (req) => {
    const generatedContent = await generateCustomInsult(req.target, req.tone, req.topic);

    // Save the generated insult to the database
    const row = await insultDB.queryRow<{
      id: number;
      content: string;
      tone: InsultTone;
      category: string | null;
      is_user_generated: boolean;
      created_at: Date;
    }>`
      INSERT INTO insults (content, tone, category, is_user_generated)
      VALUES (${generatedContent}, ${req.tone}, ${req.topic || "generated"}, true)
      RETURNING *
    `;

    if (!row) {
      throw new Error("Failed to save generated insult");
    }

    return {
      insult: {
        id: row.id,
        content: row.content,
        tone: row.tone,
        category: row.category || undefined,
        isUserGenerated: row.is_user_generated,
        createdAt: row.created_at,
      },
    };
  }
);
