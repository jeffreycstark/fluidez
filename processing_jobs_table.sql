-- Processing Jobs Table for queuing OCR and other async tasks
-- Run this in Supabase SQL editor

CREATE TABLE IF NOT EXISTS processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID REFERENCES attempts(id) ON DELETE CASCADE,
  item_id TEXT,
  path TEXT NOT NULL,
  kind TEXT NOT NULL, -- 'audio' | 'scan' | 'ocr_text'
  status TEXT DEFAULT 'pending', -- 'pending' | 'processing' | 'completed' | 'failed'
  metadata JSONB,
  result JSONB, -- Store processing results (OCR text, transcription, etc.)
  error TEXT, -- Error message if failed
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for query performance
CREATE INDEX IF NOT EXISTS idx_processing_jobs_attempt_id ON processing_jobs(attempt_id);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_status ON processing_jobs(status);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_kind ON processing_jobs(kind);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_created_at ON processing_jobs(created_at);

-- Enable Row Level Security
ALTER TABLE processing_jobs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can view their own processing jobs
CREATE POLICY "Users can view own processing jobs" ON processing_jobs
  FOR SELECT USING (
    attempt_id IN (
      SELECT id FROM attempts WHERE learner_id = auth.uid()::text
    )
  );

-- Service role can do everything (for Edge Functions and backend processing)
CREATE POLICY "Service role has full access" ON processing_jobs
  FOR ALL USING (auth.role() = 'service_role');

-- Function to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_processing_jobs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function when processing_jobs are updated
CREATE TRIGGER trigger_update_processing_jobs_updated_at
  BEFORE UPDATE ON processing_jobs
  FOR EACH ROW
  EXECUTE FUNCTION update_processing_jobs_updated_at();

-- Function to transition job status
CREATE OR REPLACE FUNCTION update_job_status(
  job_id UUID,
  new_status TEXT,
  result_data JSONB DEFAULT NULL,
  error_message TEXT DEFAULT NULL
)
RETURNS processing_jobs AS $$
DECLARE
  updated_job processing_jobs;
BEGIN
  UPDATE processing_jobs
  SET
    status = new_status,
    started_at = CASE
      WHEN new_status = 'processing' AND started_at IS NULL
      THEN NOW()
      ELSE started_at
    END,
    completed_at = CASE
      WHEN new_status IN ('completed', 'failed')
      THEN NOW()
      ELSE completed_at
    END,
    result = COALESCE(result_data, result),
    error = COALESCE(error_message, error)
  WHERE id = job_id
  RETURNING * INTO updated_job;

  RETURN updated_job;
END;
$$ LANGUAGE plpgsql;

-- Sample query to get pending jobs for processing
-- SELECT * FROM processing_jobs
-- WHERE status = 'pending'
-- ORDER BY created_at ASC
-- LIMIT 10;