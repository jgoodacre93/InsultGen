export type InsultTone = "sarcastic" | "witty" | "brutal";

export interface Insult {
  id: number;
  content: string;
  tone: InsultTone;
  category?: string;
  isUserGenerated: boolean;
  createdAt: Date;
}

export interface FavoriteInsult {
  id: number;
  insultId: number;
  userSession: string;
  createdAt: Date;
  insult?: Insult;
}

export interface BattleSession {
  id: number;
  userSession: string;
  userScore: number;
  aiScore: number;
  roundNumber: number;
  status: "active" | "completed";
  createdAt: Date;
  updatedAt: Date;
}

export interface BattleRound {
  id: number;
  battleSessionId: number;
  roundNumber: number;
  userInsult?: string;
  aiInsult: string;
  winner?: "user" | "ai" | "tie";
  createdAt: Date;
}
