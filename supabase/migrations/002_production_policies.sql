-- Production RLS Policies for Fluidez
-- Run this after the main schema migration

-- Drop existing development policies
DROP POLICY IF EXISTS "Enable read access for all users" ON attempts;
DROP POLICY IF EXISTS "Enable insert for all users" ON attempts;
DROP POLICY IF EXISTS "Enable update for all users" ON attempts;
DROP POLICY IF EXISTS "Enable read access for all users" ON items;
DROP POLICY IF EXISTS "Enable read access for all users" ON events;
DROP POLICY IF EXISTS "Enable insert for all users" ON events;
DROP POLICY IF EXISTS "Enable read access for all users" ON artifacts;
DROP POLICY IF EXISTS "Enable insert for all users" ON artifacts;

-- ATTEMPTS: Users can only access their own attempts
CREATE POLICY "Users can view own attempts" ON attempts
  FOR SELECT USING (
    auth.uid()::text = learner_id OR
    learner_id LIKE 'anon-%' -- Allow anonymous attempts
  );

CREATE POLICY "Users can create own attempts" ON attempts
  FOR INSERT WITH CHECK (
    auth.uid()::text = learner_id OR
    learner_id LIKE 'anon-%' -- Allow anonymous attempts
  );

CREATE POLICY "Users can update own attempts" ON attempts
  FOR UPDATE USING (
    auth.uid()::text = learner_id OR
    learner_id LIKE 'anon-%'
  );

-- ITEMS: Public read access (learning content)
CREATE POLICY "Public read access to items" ON items
  FOR SELECT USING (true);

-- EVENTS: Users can access events for their attempts
CREATE POLICY "Users can view events for own attempts" ON events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM attempts
      WHERE attempts.id = events.attempt_id
      AND (auth.uid()::text = attempts.learner_id OR attempts.learner_id LIKE 'anon-%')
    )
  );

CREATE POLICY "Users can create events for own attempts" ON events
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM attempts
      WHERE attempts.id = events.attempt_id
      AND (auth.uid()::text = attempts.learner_id OR attempts.learner_id LIKE 'anon-%')
    )
  );

-- ARTIFACTS: Users can access artifacts for their attempts
CREATE POLICY "Users can view artifacts for own attempts" ON artifacts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM attempts
      WHERE attempts.id = artifacts.attempt_id
      AND (auth.uid()::text = attempts.learner_id OR attempts.learner_id LIKE 'anon-%')
    )
  );

CREATE POLICY "Users can create artifacts for own attempts" ON artifacts
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM attempts
      WHERE attempts.id = artifacts.attempt_id
      AND (auth.uid()::text = attempts.learner_id OR attempts.learner_id LIKE 'anon-%')
    )
  );

-- PROCESSING_JOBS: Service role only (workers need service key)
CREATE POLICY "Service role only" ON processing_jobs
  FOR ALL USING (
    auth.role() = 'service_role'
  );

-- Storage Policies
-- Run in Supabase Dashboard -> Storage -> Policies

-- artifacts bucket: Users can upload/download own files
INSERT INTO storage.policies (name, bucket_id, operation, definition)
VALUES 
  ('Users can upload artifacts', 'artifacts', 'INSERT', 
   '{"expression": "auth.uid()::text = (storage.foldername(name))[1]"}'::jsonb),
  ('Users can view own artifacts', 'artifacts', 'SELECT',
   '{"expression": "auth.uid()::text = (storage.foldername(name))[1]"}'::jsonb)
ON CONFLICT DO NOTHING;

-- Enable Realtime for events table (for NLP metrics)
ALTER PUBLICATION supabase_realtime ADD TABLE events;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated;