import express from "express";
import Database from "better-sqlite3";
import { generateCustomInsult, generateBattleInsult, determineWinner } from "./insult-generator.js";

const app = express();
app.use(express.json());

const db = new Database("./insults.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS insults (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    tone TEXT NOT NULL,
    category TEXT,
    is_user_generated INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS favorite_insults (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    insult_id INTEGER NOT NULL,
    user_session TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (insult_id) REFERENCES insults(id),
    UNIQUE(insult_id, user_session)
  );

  CREATE TABLE IF NOT EXISTS battle_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_session TEXT NOT NULL,
    user_score INTEGER DEFAULT 0,
    ai_score INTEGER DEFAULT 0,
    round_number INTEGER DEFAULT 1,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS battle_rounds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    battle_session_id INTEGER NOT NULL,
    round_number INTEGER NOT NULL,
    user_insult TEXT,
    ai_insult TEXT NOT NULL,
    winner TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (battle_session_id) REFERENCES battle_sessions(id)
  );
`);

const DEFAULT_INULTS = [
  { content: "You're about as useful as a screen door on a submarine.", tone: "witty", category: "classic" },
  { content: "I'd agree with you but then we'd both be wrong.", tone: "sarcastic", category: "classic" },
  { content: "You're the reason the gene pool needs a lifeguard.", tone: "brutal", category: "classic" },
  { content: "I'm not saying I hate you, but I would unplug your life support to charge my phone.", tone: "witty", category: "tech" },
  { content: "You bring everyone so much joy... when you leave.", tone: "sarcastic", category: "classic" },
  { content: "You're like a software update that somehow made things worse.", tone: "witty", category: "tech" },
  { content: "I'd call you a thinking cap, but nature beat me to it.", tone: "witty", category: "classic" },
  { content: "You're so dense that light bends around you.", tone: "brutal", category: "classic" },
  { content: "Your confidence is truly inspiring—almost as inspiring as your complete lack of self-awareness.", tone: "sarcastic", category: "classic" },
  { content: "You're the reason the垃圾桶 would be an upgrade.", tone: "brutal", category: "classic" },
  { content: "I've seen better arguments in fortune cookies.", tone: "brutal", category: "classic" },
  { content: "You're like a lighthouse in a fog—completely useless and somehow still disappointing.", tone: "witty", category: "classic" },
];

const seedStmt = db.prepare("INSERT OR IGNORE INTO insults (content, tone, category) VALUES (?, ?, ?)");
for (const insult of DEFAULT_INULTS) {
  seedStmt.run(insult.content, insult.tone, insult.category);
}

function rowToInsult(row: any) {
  return {
    id: row.id,
    content: row.content,
    tone: row.tone,
    category: row.category || undefined,
    isUserGenerated: Boolean(row.is_user_generated),
    createdAt: row.created_at,
  };
}

app.get("/insults/random", (req, res) => {
  const { tone, category } = req.query;
  let query = "SELECT * FROM insults WHERE 1=1";
  const params: any[] = [];

  if (tone) {
    query += " AND tone = ?";
    params.push(tone);
  }
  if (category) {
    query += " AND category = ?";
    params.push(category);
  }
  query += " ORDER BY RANDOM() LIMIT 1";

  const row = db.prepare(query).get(...params);
  if (row) {
    return res.json({ insult: rowToInsult(row) });
  }

  const fallback = db.prepare("SELECT * FROM insults ORDER BY RANDOM() LIMIT 1").get();
  if (!fallback) {
    return res.status(404).json({ error: "No insults found" });
  }
  res.json({ insult: rowToInsult(fallback) });
});

app.post("/insults/generate", (req, res) => {
  const { target, tone, topic } = req.body;
  const content = generateCustomInsult({ target, tone, topic });
  const result = db.prepare(
    "INSERT INTO insults (content, tone, category, is_user_generated) VALUES (?, ?, ?, 1) RETURNING *"
  ).get(content, tone || "witty", topic || "generated") as any;
  
  res.json({ insult: rowToInsult(result) });
});

app.post("/insults/favorites", (req, res) => {
  const { insultId, userSession } = req.body;
  try {
    db.prepare("INSERT INTO favorite_insults (insult_id, user_session) VALUES (?, ?)").run(insultId, userSession);
    res.json({ success: true });
  } catch (error: any) {
    if (error.message.includes("UNIQUE")) {
      return res.status(409).json({ error: "Already in favorites" });
    }
    res.status(500).json({ error: error.message });
  }
});

app.delete("/insults/favorites", (req, res) => {
  const { insultId, userSession } = req.body;
  db.prepare("DELETE FROM favorite_insults WHERE insult_id = ? AND user_session = ?").run(insultId, userSession);
  res.json({ success: true });
});

app.get("/insults/favorites", (req, res) => {
  const { userSession } = req.query;
  const rows = db.prepare(`
    SELECT f.*, i.content as insult_content, i.tone as insult_tone, 
           i.category as insult_category, i.is_user_generated as insult_is_user_generated,
           i.created_at as insult_created_at
    FROM favorite_insults f
    JOIN insults i ON f.insult_id = i.id
    WHERE f.user_session = ?
    ORDER BY f.created_at DESC
  `).all(userSession as string);

  const favorites = rows.map((row: any) => ({
    id: row.id,
    insultId: row.insult_id,
    userSession: row.user_session,
    createdAt: row.created_at,
    insult: {
      id: row.insult_id,
      content: row.insult_content,
      tone: row.insult_tone,
      category: row.insult_category || undefined,
      isUserGenerated: Boolean(row.insult_is_user_generated),
      createdAt: row.insult_created_at,
    },
  }));

  res.json({ favorites });
});

app.post("/insults/battle/start", (req, res) => {
  const { userSession } = req.body;
  
  const session = db.prepare("INSERT INTO battle_sessions (user_session) VALUES (?)").run(userSession);
  const sessionId = session.lastInsertRowid;

  const aiInsult = generateBattleInsult();

  db.prepare("INSERT INTO battle_rounds (battle_session_id, round_number, ai_insult) VALUES (?, 1, ?)")
    .run(sessionId, aiInsult);

  const row = db.prepare("SELECT * FROM battle_sessions WHERE id = ?").get(sessionId) as any;
  res.json({
    battleSession: {
      id: row.id,
      userSession: row.user_session,
      userScore: row.user_score,
      aiScore: row.ai_score,
      roundNumber: row.round_number,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    aiInsult,
  });
});

app.post("/insults/battle/submit", (req, res) => {
  const { battleSessionId, userInsult } = req.body;

  const session = db.prepare("SELECT * FROM battle_sessions WHERE id = ? AND status = 'active'")
    .get(battleSessionId) as any;
  
  if (!session) {
    return res.status(404).json({ error: "Battle not found or completed" });
  }

  const currentRound = db.prepare(
    "SELECT * FROM battle_rounds WHERE battle_session_id = ? AND round_number = ?"
  ).get(battleSessionId, session.round_number) as any;

  const winner = determineWinner(userInsult, currentRound.ai_insult);

  db.prepare("UPDATE battle_rounds SET user_insult = ?, winner = ? WHERE id = ?")
    .run(userInsult, winner, currentRound.id);

  let newUserScore = session.user_score;
  let newAiScore = session.ai_score;
  if (winner === "user") newUserScore++;
  if (winner === "ai") newAiScore++;

  const nextRound = session.round_number + 1;
  const battleComplete = nextRound > 5;

  if (battleComplete) {
    db.prepare("UPDATE battle_sessions SET user_score = ?, ai_score = ?, status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(newUserScore, newAiScore, battleSessionId);
  } else {
    db.prepare("UPDATE battle_sessions SET user_score = ?, ai_score = ?, round_number = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(newUserScore, newAiScore, nextRound, battleSessionId);
  }

  let aiInsult = "";
  if (!battleComplete) {
    aiInsult = generateBattleInsult();
    db.prepare("INSERT INTO battle_rounds (battle_session_id, round_number, ai_insult) VALUES (?, ?, ?)")
      .run(battleSessionId, nextRound, aiInsult);
  }

  res.json({
    winner,
    aiInsult,
    userScore: newUserScore,
    aiScore: newAiScore,
    roundNumber: session.round_number,
    battleComplete,
  });
});

app.get("/insults/battle/:battleSessionId", (req, res) => {
  const { battleSessionId } = req.params;

  const session = db.prepare("SELECT * FROM battle_sessions WHERE id = ?").get(battleSessionId) as any;
  if (!session) {
    return res.status(404).json({ error: "Battle not found" });
  }

  const rounds = db.prepare("SELECT * FROM battle_rounds WHERE battle_session_id = ? ORDER BY round_number")
    .all(battleSessionId);

  res.json({
    battleSession: {
      id: session.id,
      userSession: session.user_session,
      userScore: session.user_score,
      aiScore: session.ai_score,
      roundNumber: session.round_number,
      status: session.status,
      createdAt: session.created_at,
      updatedAt: session.updated_at,
    },
    rounds: rounds.map((r: any) => ({
      id: r.id,
      battleSessionId: r.battle_session_id,
      roundNumber: r.round_number,
      userInsult: r.user_insult || undefined,
      aiInsult: r.ai_insult,
      winner: r.winner || undefined,
      createdAt: r.created_at,
    })),
  });
});

app.use(express.static("../frontend/dist"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
