import { api } from "encore.dev/api";
import { insultDB } from "./db";
import type { Insult, InsultTone } from "./types";

interface RandomInsultRequest {
  tone?: InsultTone;
  category?: string;
}

interface RandomInsultResponse {
  insult: Insult;
}

// Retrieves a random insult from the database, optionally filtered by tone and category.
export const random = api<RandomInsultRequest, RandomInsultResponse>(
  { expose: true, method: "GET", path: "/insults/random" },
  async (req) => {
    let query = "SELECT * FROM insults WHERE 1=1";
    const params: any[] = [];
    let paramIndex = 1;

    if (req.tone) {
      query += ` AND tone = $${paramIndex}`;
      params.push(req.tone);
      paramIndex++;
    }

    if (req.category) {
      query += ` AND category = $${paramIndex}`;
      params.push(req.category);
      paramIndex++;
    }

    query += " ORDER BY RANDOM() LIMIT 1";

    const row = await insultDB.rawQueryRow<{
      id: number;
      content: string;
      tone: InsultTone;
      category: string | null;
      is_user_generated: boolean;
      created_at: Date;
    }>(query, ...params);

    if (!row) {
      // Fallback to any random insult if no matches found
      const fallbackRow = await insultDB.queryRow<{
        id: number;
        content: string;
        tone: InsultTone;
        category: string | null;
        is_user_generated: boolean;
        created_at: Date;
      }>`SELECT * FROM insults ORDER BY RANDOM() LIMIT 1`;

      if (!fallbackRow) {
        throw new Error("No insults found in database");
      }

      return {
        insult: {
          id: fallbackRow.id,
          content: fallbackRow.content,
          tone: fallbackRow.tone,
          category: fallbackRow.category || undefined,
          isUserGenerated: fallbackRow.is_user_generated,
          createdAt: fallbackRow.created_at,
        },
      };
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
