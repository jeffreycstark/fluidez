-- Complete database schema for the speaking flow application
-- Run this in Supabase SQL editor

-- 1. ATTEMPTS TABLE
-- Stores each learning session attempt
CREATE TABLE IF NOT EXISTS attempts(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id TEXT NOT NULL,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  meta JSONB
);

-- 2. ITEMS TABLE
-- Stores the learning items (words, phrases, etc.)
CREATE TABLE IF NOT EXISTS items(
  id TEXT PRIMARY KEY,  -- e.g., "word_hello", "phrase_howareyou"
  type TEXT NOT NULL,    -- word | phrase | sentence
  content TEXT NOT NULL, -- The actual text content
  difficulty INTEGER,    -- Difficulty level (1-5)
  meta JSONB            -- Additional metadata (translations, hints, etc.)
);

-- 3. EVENTS TABLE
-- Stores all events during an attempt (user actions, system events)
CREATE TABLE IF NOT EXISTS events(
  id BIGSERIAL PRIMARY KEY,
  attempt_id UUID REFERENCES attempts(id) ON DELETE CASCADE,
  t NUMERIC,        -- Time offset in seconds from attempt start
  type TEXT,        -- Event type (e.g., 'start_recording', 'stop_recording', 'item_shown')
  item_id TEXT,     -- Reference to items table if applicable
  payload JSONB     -- Event-specific data
);

-- 4. ARTIFACTS TABLE
-- Stores generated artifacts (audio recordings, scans, etc.)
CREATE TABLE IF NOT EXISTS artifacts(
  id BIGSERIAL PRIMARY KEY,
  attempt_id UUID REFERENCES attempts(id) ON DELETE CASCADE,
  item_id TEXT,
  kind TEXT,           -- audio | scan | ocr_text
  storage_key TEXT,    -- Path in Supabase Storage
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INDEXES for performance optimization
CREATE INDEX IF NOT EXISTS idx_attempts_learner_id ON attempts(learner_id);
CREATE INDEX IF NOT EXISTS idx_attempts_started_at ON attempts(started_at);
CREATE INDEX IF NOT EXISTS idx_events_attempt_id ON events(attempt_id);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
CREATE INDEX IF NOT EXISTS idx_events_item_id ON events(item_id);
CREATE INDEX IF NOT EXISTS idx_artifacts_attempt_id ON artifacts(attempt_id);
CREATE INDEX IF NOT EXISTS idx_artifacts_item_id ON artifacts(item_id);
CREATE INDEX IF NOT EXISTS idx_artifacts_kind ON artifacts(kind);

-- Enable Row Level Security on all tables
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE artifacts ENABLE ROW LEVEL SECURITY;

-- RLS Policies (adjust based on your auth requirements)
-- For now, these are permissive for development

-- Attempts policies
CREATE POLICY "Enable read access for all users" ON attempts
  FOR SELECT USING (true);

CREATE POLICY "Enable insert for all users" ON attempts
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Enable update for all users" ON attempts
  FOR UPDATE USING (true);

-- Items policies (items are read-only for most users)
CREATE POLICY "Enable read access for all users" ON items
  FOR SELECT USING (true);

-- Events policies
CREATE POLICY "Enable read access for all users" ON events
  FOR SELECT USING (true);

CREATE POLICY "Enable insert for all users" ON events
  FOR INSERT WITH CHECK (true);

-- Artifacts policies
CREATE POLICY "Enable read access for all users" ON artifacts
  FOR SELECT USING (true);

CREATE POLICY "Enable insert for all users" ON artifacts
  FOR INSERT WITH CHECK (true);

-- Sample data for items table (optional)
INSERT INTO items (id, type, content, difficulty, meta) VALUES
  ('word_hello', 'word', 'Hello', 1, '{"translation": "Hola", "category": "greetings"}'),
  ('word_goodbye', 'word', 'Goodbye', 1, '{"translation": "Adiós", "category": "greetings"}'),
  ('phrase_howareyou', 'phrase', 'How are you?', 2, '{"translation": "¿Cómo estás?", "category": "greetings"}'),
  ('phrase_thankyou', 'phrase', 'Thank you', 1, '{"translation": "Gracias", "category": "polite"}'),
  ('sentence_nice_meet', 'sentence', 'Nice to meet you', 2, '{"translation": "Mucho gusto", "category": "greetings"}')
ON CONFLICT (id) DO NOTHING;

-- Function to automatically update finished_at when attempt completes
CREATE OR REPLACE FUNCTION update_attempt_finished_at()
RETURNS TRIGGER AS $$
BEGIN
  -- If a 'completed' event is inserted, update the attempt's finished_at
  IF NEW.type = 'completed' THEN
    UPDATE attempts
    SET finished_at = NOW()
    WHERE id = NEW.attempt_id AND finished_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function when events are inserted
CREATE TRIGGER trigger_update_attempt_finished
  AFTER INSERT ON events
  FOR EACH ROW
  EXECUTE FUNCTION update_attempt_finished_at();

-- Create storage buckets (run in Supabase Dashboard -> Storage)
-- 1. Create 'audio-recordings' bucket for audio artifacts
-- 2. Create 'scans' bucket for image scans
-- 3. Set appropriate policies for public/authenticated access