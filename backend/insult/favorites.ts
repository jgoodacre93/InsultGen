import { api, APIError } from "encore.dev/api";
import { insultDB } from "./db";
import type { FavoriteInsult, Insult } from "./types";

interface AddFavoriteRequest {
  insultId: number;
  userSession: string;
}

interface RemoveFavoriteRequest {
  insultId: number;
  userSession: string;
}

interface ListFavoritesRequest {
  userSession: string;
}

interface ListFavoritesResponse {
  favorites: (FavoriteInsult & { insult: Insult })[];
}

// Adds an insult to the user's favorites list.
export const addFavorite = api<AddFavoriteRequest, void>(
  { expose: true, method: "POST", path: "/insults/favorites" },
  async (req) => {
    try {
      await insultDB.exec`
        INSERT INTO favorite_insults (insult_id, user_session)
        VALUES (${req.insultId}, ${req.userSession})
      `;
    } catch (error) {
      // Handle unique constraint violation (already favorited)
      if (error instanceof Error && error.message.includes("duplicate")) {
        throw APIError.alreadyExists("Insult already in favorites");
      }
      throw error;
    }
  }
);

// Removes an insult from the user's favorites list.
export const removeFavorite = api<RemoveFavoriteRequest, void>(
  { expose: true, method: "DELETE", path: "/insults/favorites" },
  async (req) => {
    await insultDB.exec`
      DELETE FROM favorite_insults
      WHERE insult_id = ${req.insultId} AND user_session = ${req.userSession}
    `;
  }
);

// Retrieves all favorite insults for a user session.
export const listFavorites = api<ListFavoritesRequest, ListFavoritesResponse>(
  { expose: true, method: "GET", path: "/insults/favorites" },
  async (req) => {
    const rows = await insultDB.queryAll<{
      id: number;
      insult_id: number;
      user_session: string;
      created_at: Date;
      insult_content: string;
      insult_tone: string;
      insult_category: string | null;
      insult_is_user_generated: boolean;
      insult_created_at: Date;
    }>`
      SELECT 
        f.id,
        f.insult_id,
        f.user_session,
        f.created_at,
        i.content as insult_content,
        i.tone as insult_tone,
        i.category as insult_category,
        i.is_user_generated as insult_is_user_generated,
        i.created_at as insult_created_at
      FROM favorite_insults f
      JOIN insults i ON f.insult_id = i.id
      WHERE f.user_session = ${req.userSession}
      ORDER BY f.created_at DESC
    `;

    const favorites = rows.map(row => ({
      id: row.id,
      insultId: row.insult_id,
      userSession: row.user_session,
      createdAt: row.created_at,
      insult: {
        id: row.insult_id,
        content: row.insult_content,
        tone: row.insult_tone as any,
        category: row.insult_category || undefined,
        isUserGenerated: row.insult_is_user_generated,
        createdAt: row.insult_created_at,
      },
    }));

    return { favorites };
  }
);
