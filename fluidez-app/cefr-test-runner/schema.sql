-- SQL schema for Supabase
-- Run this in your Supabase SQL editor

-- Create attempts table
CREATE TABLE IF NOT EXISTS attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id text NOT NULL,
  started_at timestamptz DEFAULT now(),
  finished_at timestamptz,
  meta jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_attempts_learner_id ON attempts(learner_id);
CREATE INDEX IF NOT EXISTS idx_attempts_started_at ON attempts(started_at);

-- Enable Row Level Security (optional but recommended)
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;

-- Create a policy to allow all operations (adjust for production)
CREATE POLICY "Allow all operations on attempts" ON attempts
  FOR ALL
  USING (true)
  WITH CHECK (true);