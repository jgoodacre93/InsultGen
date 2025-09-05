-- Add indexes on frequently queried columns for better performance

-- Index on insults table
CREATE INDEX idx_insults_tone ON insults(tone);
CREATE INDEX idx_insults_category ON insults(category);
CREATE INDEX idx_insults_tone_category ON insults(tone, category);
CREATE INDEX idx_insults_is_user_generated ON insults(is_user_generated);

-- Index on favorite_insults table
CREATE INDEX idx_favorite_insults_user_session ON favorite_insults(user_session);
CREATE INDEX idx_favorite_insults_insult_id ON favorite_insults(insult_id);
CREATE INDEX idx_favorite_insults_user_session_created_at ON favorite_insults(user_session, created_at DESC);

-- Index on battle_sessions table
CREATE INDEX idx_battle_sessions_user_session ON battle_sessions(user_session);
CREATE INDEX idx_battle_sessions_status ON battle_sessions(status);
CREATE INDEX idx_battle_sessions_user_session_status ON battle_sessions(user_session, status);
CREATE INDEX idx_battle_sessions_created_at ON battle_sessions(created_at DESC);

-- Index on battle_rounds table
CREATE INDEX idx_battle_rounds_battle_session_id ON battle_rounds(battle_session_id);
CREATE INDEX idx_battle_rounds_round_number ON battle_rounds(round_number);
CREATE INDEX idx_battle_rounds_battle_session_round ON battle_rounds(battle_session_id, round_number);
CREATE INDEX idx_battle_rounds_winner ON battle_rounds(winner);
