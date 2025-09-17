-- Create attempts table for storing learner attempt data
CREATE TABLE IF NOT EXISTS attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id VARCHAR(255) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create an index on learner_id for faster lookups
CREATE INDEX idx_attempts_learner_id ON attempts(learner_id);

-- Create an index on started_at for time-based queries
CREATE INDEX idx_attempts_started_at ON attempts(started_at);

-- Add a trigger to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_attempts_updated_at BEFORE UPDATE
    ON attempts FOR EACH ROW
    EXECUTE PROCEDURE update_updated_at_column();

-- Enable Row Level Security (optional but recommended)
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;

-- Example RLS policy (adjust based on your auth requirements)
-- This allows users to only see their own attempts
-- CREATE POLICY "Users can view own attempts" ON attempts
--     FOR SELECT USING (auth.uid()::text = learner_id);

-- CREATE POLICY "Users can insert own attempts" ON attempts
--     FOR INSERT WITH CHECK (auth.uid()::text = learner_id);

-- CREATE POLICY "Users can update own attempts" ON attempts
--     FOR UPDATE USING (auth.uid()::text = learner_id);