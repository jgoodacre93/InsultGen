CREATE TABLE insults (
  id BIGSERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  tone VARCHAR(50) NOT NULL,
  category VARCHAR(50),
  is_user_generated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE favorite_insults (
  id BIGSERIAL PRIMARY KEY,
  insult_id BIGINT NOT NULL REFERENCES insults(id) ON DELETE CASCADE,
  user_session VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(insult_id, user_session)
);

CREATE TABLE battle_sessions (
  id BIGSERIAL PRIMARY KEY,
  user_session VARCHAR(255) NOT NULL,
  user_score INTEGER NOT NULL DEFAULT 0,
  ai_score INTEGER NOT NULL DEFAULT 0,
  round_number INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE battle_rounds (
  id BIGSERIAL PRIMARY KEY,
  battle_session_id BIGINT NOT NULL REFERENCES battle_sessions(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  user_insult TEXT,
  ai_insult TEXT NOT NULL,
  winner VARCHAR(10), -- 'user', 'ai', 'tie'
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Insert some pre-loaded insults
INSERT INTO insults (content, tone, category) VALUES
('Your code is so bad, even Stack Overflow gave up on you.', 'sarcastic', 'programming'),
('I''d agree with you, but then we''d both be wrong.', 'witty', 'general'),
('You''re not stupid; you just have bad luck thinking.', 'brutal', 'intelligence'),
('If ignorance is bliss, you must be the happiest person alive.', 'sarcastic', 'intelligence'),
('You bring everyone so much joy... when you leave the room.', 'witty', 'presence'),
('I''m not saying you''re ugly, but when you were born, the doctor slapped your parents.', 'brutal', 'appearance'),
('You''re like a cloud. When you disappear, it''s a beautiful day.', 'sarcastic', 'presence'),
('I would roast you, but my mom said I''m not allowed to burn trash.', 'brutal', 'general'),
('You''re proof that evolution can go in reverse.', 'brutal', 'intelligence'),
('I''d call you a tool, but tools are actually useful.', 'witty', 'general'),
('Your mama so old, she walked out of a museum and the alarm went off.', 'witty', 'yo_mama'),
('Your mama so slow, it took her 9 months to make a joke.', 'sarcastic', 'yo_mama'),
('Your mama so ugly, when she entered an ugly contest, they said "Sorry, no professionals."', 'brutal', 'yo_mama'),
('Your mama so fat, when she skips breakfast, the stock market drops.', 'witty', 'yo_mama'),
('Your mama so short, she has to slam dunk her bus fare.', 'sarcastic', 'yo_mama');
