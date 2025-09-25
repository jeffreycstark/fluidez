-- Phase 2: CEFR-Enhanced Database Schema Migration
-- Run this in Supabase SQL editor after the base schema

-- 1. LEARNERS TABLE
-- Central learner profile with CEFR progression tracking
CREATE TABLE IF NOT EXISTS learners (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  name TEXT,
  current_level TEXT CHECK (current_level IN ('A1','A2','B1','B2','C1','C2')),
  target_level TEXT CHECK (target_level IN ('A1','A2','B1','B2','C1','C2')),
  native_language TEXT,
  learning_goals TEXT[],
  placement_completed BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. CEFR ASSESSMENTS TABLE
-- Stores all CEFR level assessments with detailed skill breakdowns
CREATE TABLE IF NOT EXISTS cefr_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1','C2')),
  confidence NUMERIC(3,2) CHECK (confidence >= 0 AND confidence <= 1),

  -- Detailed skill scores (0.0 - 1.0 for each skill area)
  skill_scores JSONB NOT NULL DEFAULT '{
    "speaking": {"score": 0, "confidence": 0, "evidence_count": 0},
    "listening": {"score": 0, "confidence": 0, "evidence_count": 0},
    "reading": {"score": 0, "confidence": 0, "evidence_count": 0},
    "writing": {"score": 0, "confidence": 0, "evidence_count": 0}
  }',

  -- Evidence supporting the assessment
  evidence JSONB NOT NULL DEFAULT '[]',

  -- Assessment context
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('placement', 'progress', 'final', 'adaptive')),
  trigger_event TEXT, -- What triggered this assessment

  assessed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. READING PASSAGES TABLE
-- CEFR-graded reading materials for comprehension assessment
CREATE TABLE IF NOT EXISTS reading_passages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1','C2')),

  -- Passage metadata
  word_count INTEGER,
  estimated_minutes INTEGER,
  lexical_complexity NUMERIC(3,2), -- 0.0 - 1.0
  syntactic_complexity NUMERIC(3,2), -- 0.0 - 1.0

  -- Content classification
  topics TEXT[],
  genre TEXT, -- news, literature, academic, conversational, etc.

  -- Questions and assessment data
  comprehension_questions JSONB DEFAULT '[]',
  vocabulary_targets TEXT[],

  meta JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  active BOOLEAN DEFAULT true
);

-- 4. PLACEMENT TEST ITEMS TABLE
-- Questions and tasks for the adaptive placement test
CREATE TABLE IF NOT EXISTS placement_test_items (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('multiple_choice', 'cloze', 'audio_response', 'image_description')),
  level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1','C2')),
  skill_area TEXT NOT NULL CHECK (skill_area IN ('speaking', 'listening', 'reading', 'writing', 'grammar', 'vocabulary')),

  -- Question content
  prompt TEXT NOT NULL,
  options JSONB, -- For multiple choice
  correct_answer TEXT,
  audio_url TEXT, -- For listening items
  image_url TEXT, -- For visual items

  -- Psychometric properties
  difficulty NUMERIC(3,2) CHECK (difficulty >= 0 AND difficulty <= 1),
  discrimination NUMERIC(3,2), -- Item discrimination index
  usage_count INTEGER DEFAULT 0,
  correct_rate NUMERIC(3,2),

  -- Content metadata
  tags TEXT[],
  estimated_seconds INTEGER,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  active BOOLEAN DEFAULT true
);

-- 5. ENHANCE EXISTING ITEMS TABLE
-- Add CEFR alignment to existing learning items
ALTER TABLE items ADD COLUMN IF NOT EXISTS cefr_level TEXT CHECK (cefr_level IN ('A1','A2','B1','B2','C1','C2'));
ALTER TABLE items ADD COLUMN IF NOT EXISTS skill_area TEXT CHECK (skill_area IN ('speaking', 'listening', 'reading', 'writing', 'grammar', 'vocabulary'));
ALTER TABLE items ADD COLUMN IF NOT EXISTS complexity_score NUMERIC(3,2) CHECK (complexity_score >= 0 AND complexity_score <= 1);
ALTER TABLE items ADD COLUMN IF NOT EXISTS usage_stats JSONB DEFAULT '{"presented": 0, "completed": 0, "success_rate": 0}';

-- 6. ENHANCE EXISTING ATTEMPTS TABLE
-- Add learner reference and CEFR context
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS learner_id_ref TEXT REFERENCES learners(id);
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS session_type TEXT CHECK (session_type IN ('placement', 'practice', 'assessment', 'adaptive'));
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS target_level TEXT CHECK (target_level IN ('A1','A2','B1','B2','C1','C2'));

-- INDEXES for performance optimization
CREATE INDEX IF NOT EXISTS idx_learners_current_level ON learners(current_level);
CREATE INDEX IF NOT EXISTS idx_learners_placement_completed ON learners(placement_completed);
CREATE INDEX IF NOT EXISTS idx_cefr_assessments_learner_id ON cefr_assessments(learner_id);
CREATE INDEX IF NOT EXISTS idx_cefr_assessments_level ON cefr_assessments(level);
CREATE INDEX IF NOT EXISTS idx_cefr_assessments_type ON cefr_assessments(assessment_type);
CREATE INDEX IF NOT EXISTS idx_reading_passages_level ON reading_passages(level);
CREATE INDEX IF NOT EXISTS idx_reading_passages_active ON reading_passages(active);
CREATE INDEX IF NOT EXISTS idx_placement_test_items_level ON placement_test_items(level);
CREATE INDEX IF NOT EXISTS idx_placement_test_items_skill ON placement_test_items(skill_area);
CREATE INDEX IF NOT EXISTS idx_placement_test_items_active ON placement_test_items(active);
CREATE INDEX IF NOT EXISTS idx_items_cefr_level ON items(cefr_level);
CREATE INDEX IF NOT EXISTS idx_items_skill_area ON items(skill_area);

-- RLS POLICIES
ALTER TABLE learners ENABLE ROW LEVEL SECURITY;
ALTER TABLE cefr_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_passages ENABLE ROW LEVEL SECURITY;
ALTER TABLE placement_test_items ENABLE ROW LEVEL SECURITY;

-- Learner policies (users can manage their own profile)
CREATE POLICY "Users can view their own learner profile" ON learners
  FOR SELECT USING (id = current_user_id());

CREATE POLICY "Users can insert their own learner profile" ON learners
  FOR INSERT WITH CHECK (id = current_user_id());

CREATE POLICY "Users can update their own learner profile" ON learners
  FOR UPDATE USING (id = current_user_id());

-- CEFR assessments policies (users can view their assessments)
CREATE POLICY "Users can view their CEFR assessments" ON cefr_assessments
  FOR SELECT USING (learner_id = current_user_id());

CREATE POLICY "System can insert CEFR assessments" ON cefr_assessments
  FOR INSERT WITH CHECK (true); -- Will be restricted by application logic

-- Reading passages are public for all users
CREATE POLICY "Anyone can read active passages" ON reading_passages
  FOR SELECT USING (active = true);

-- Placement test items are public for assessment
CREATE POLICY "Anyone can read active test items" ON placement_test_items
  FOR SELECT USING (active = true);

-- FUNCTIONS

-- Helper function to get current user ID (implement based on your auth system)
CREATE OR REPLACE FUNCTION current_user_id()
RETURNS TEXT AS $$
BEGIN
  -- This should return the authenticated user's ID
  -- Implementation depends on your authentication system
  RETURN auth.uid()::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update learner's updated_at timestamp
CREATE OR REPLACE FUNCTION update_learner_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for learner timestamp updates
CREATE TRIGGER trigger_update_learner_timestamp
  BEFORE UPDATE ON learners
  FOR EACH ROW
  EXECUTE FUNCTION update_learner_timestamp();

-- Function to calculate overall CEFR level from skill scores
CREATE OR REPLACE FUNCTION calculate_overall_cefr_level(skill_scores JSONB)
RETURNS TEXT AS $$
DECLARE
  speaking_score NUMERIC;
  listening_score NUMERIC;
  reading_score NUMERIC;
  writing_score NUMERIC;
  overall_score NUMERIC;
  level_thresholds NUMERIC[] := ARRAY[0.0, 0.2, 0.4, 0.6, 0.8, 1.0];
  levels TEXT[] := ARRAY['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  i INTEGER;
BEGIN
  -- Extract skill scores
  speaking_score := COALESCE((skill_scores->>'speaking'->'score')::NUMERIC, 0);
  listening_score := COALESCE((skill_scores->>'listening'->'score')::NUMERIC, 0);
  reading_score := COALESCE((skill_scores->>'reading'->'score')::NUMERIC, 0);
  writing_score := COALESCE((skill_scores->>'writing'->'score')::NUMERIC, 0);

  -- Calculate weighted average (speaking and listening slightly weighted higher)
  overall_score := (speaking_score * 0.3 + listening_score * 0.3 + reading_score * 0.2 + writing_score * 0.2);

  -- Map to CEFR level
  FOR i IN 1..array_length(level_thresholds, 1) LOOP
    IF overall_score <= level_thresholds[i] THEN
      RETURN levels[i];
    END IF;
  END LOOP;

  RETURN 'C2'; -- Default to highest level
END;
$$ LANGUAGE plpgsql;

-- SAMPLE DATA

-- Sample learners
INSERT INTO learners (id, email, name, current_level, target_level, native_language, learning_goals, placement_completed) VALUES
  ('user-demo-1', 'demo@fluidez.com', 'Demo User', 'B1', 'B2', 'Spanish', ARRAY['business_english', 'conversation'], true),
  ('user-test-1', 'test@fluidez.com', 'Test User', NULL, 'C1', 'French', ARRAY['academic_writing', 'presentation'], false)
ON CONFLICT (id) DO NOTHING;

-- Sample reading passages
INSERT INTO reading_passages (id, title, content, level, word_count, estimated_minutes, lexical_complexity, syntactic_complexity, topics, genre) VALUES
  ('passage_a1_greetings', 'Meeting New People', 'Hello! My name is Maria. I am from Spain. I am 25 years old. I work in a school. I teach English to children. I like my job very much. In my free time, I like to read books and watch movies. I have two brothers and one sister. My family is very important to me.', 'A1', 65, 2, 0.1, 0.1, ARRAY['personal_information', 'family', 'work'], 'conversational'),

  ('passage_b2_technology', 'The Future of Remote Work', 'The COVID-19 pandemic has fundamentally transformed the way we think about work. What began as an emergency response has evolved into a permanent shift in workplace culture. Remote work, once considered a luxury or exception, has become the norm for millions of employees worldwide. This transformation has brought both opportunities and challenges that organizations must navigate carefully.', 'B2', 142, 4, 0.6, 0.7, ARRAY['technology', 'workplace', 'society'], 'news'),

  ('passage_c1_climate', 'Climate Change and Economic Policy', 'The intersection of environmental policy and economic development represents one of the most complex challenges facing contemporary policymakers. While the scientific consensus on anthropogenic climate change is overwhelming, the economic implications of transitioning to sustainable practices remain contentious. Critics argue that aggressive environmental regulations could stifle economic growth, particularly in developing nations where industrial expansion is crucial for poverty alleviation.', 'C1', 187, 6, 0.8, 0.9, ARRAY['environment', 'economics', 'policy'], 'academic')
ON CONFLICT (id) DO NOTHING;

-- Sample placement test items
INSERT INTO placement_test_items (id, type, level, skill_area, prompt, options, correct_answer, difficulty, discrimination) VALUES
  ('pt_a1_vocab_1', 'multiple_choice', 'A1', 'vocabulary', 'I _____ a teacher.', '{"a": "am", "b": "is", "c": "are", "d": "be"}', 'a', 0.1, 0.8),
  ('pt_b1_grammar_1', 'multiple_choice', 'B1', 'grammar', 'If I _____ you, I would study harder.', '{"a": "am", "b": "was", "c": "were", "d": "will be"}', 'c', 0.5, 0.7),
  ('pt_c1_vocab_1', 'multiple_choice', 'C1', 'vocabulary', 'The research findings were _____ with previous studies.', '{"a": "consistent", "b": "insistent", "c": "resistant", "d": "persistent"}', 'a', 0.8, 0.6)
ON CONFLICT (id) DO NOTHING;

-- Sample CEFR assessments
INSERT INTO cefr_assessments (learner_id, level, confidence, skill_scores, evidence, assessment_type) VALUES
  ('user-demo-1', 'B1', 0.85, '{"speaking": {"score": 0.52, "confidence": 0.8, "evidence_count": 3}, "listening": {"score": 0.48, "confidence": 0.7, "evidence_count": 2}, "reading": {"score": 0.55, "confidence": 0.9, "evidence_count": 4}, "writing": {"score": 0.45, "confidence": 0.6, "evidence_count": 1}}', '[{"type": "speaking", "task": "description", "score": 0.6, "metrics": {"fluency": 0.7, "accuracy": 0.5, "complexity": 0.4}}, {"type": "reading", "passage": "passage_b1_tech", "score": 0.8, "time_seconds": 180}]', 'placement')
ON CONFLICT (id) DO NOTHING;

-- Update existing items with CEFR data
UPDATE items SET
  cefr_level = 'A1',
  skill_area = 'vocabulary',
  complexity_score = 0.1
WHERE id = 'word_hello';

UPDATE items SET
  cefr_level = 'A2',
  skill_area = 'vocabulary',
  complexity_score = 0.2
WHERE id = 'phrase_howareyou';

-- Analytics views for reporting

CREATE OR REPLACE VIEW learner_progress AS
SELECT
  l.id,
  l.name,
  l.current_level,
  l.target_level,
  l.created_at,
  ca.level as latest_assessed_level,
  ca.confidence as latest_confidence,
  ca.assessed_at as last_assessment
FROM learners l
LEFT JOIN cefr_assessments ca ON l.id = ca.learner_id
WHERE ca.assessed_at = (
  SELECT MAX(assessed_at)
  FROM cefr_assessments ca2
  WHERE ca2.learner_id = l.id
);

-- Comments for documentation
COMMENT ON TABLE learners IS 'Central learner profiles with CEFR progression tracking';
COMMENT ON TABLE cefr_assessments IS 'Comprehensive CEFR assessments with skill breakdowns and evidence';
COMMENT ON TABLE reading_passages IS 'CEFR-graded reading materials for comprehension assessment';
COMMENT ON TABLE placement_test_items IS 'Adaptive placement test questions with psychometric properties';
COMMENT ON FUNCTION calculate_overall_cefr_level IS 'Calculates overall CEFR level from individual skill scores';