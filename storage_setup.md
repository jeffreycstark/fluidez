# Supabase Storage Setup

To complete the recording upload functionality, you need to create a storage bucket in Supabase:

## Steps:

1. Go to your Supabase project dashboard
2. Navigate to **Storage** in the left sidebar
3. Click **New bucket**
4. Create a bucket named `artifacts`
5. Configure the bucket:
   - Public bucket: Toggle based on your security needs
   - File size limit: Set to at least 10MB for audio files
   - Allowed MIME types: Add `audio/webm`, `audio/webm;codecs=opus`

## Bucket Policies (if using RLS):

For authenticated users to upload:
```sql
CREATE POLICY "Authenticated users can upload artifacts"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'artifacts');

CREATE POLICY "Authenticated users can view their artifacts"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'artifacts');
```

For public access (if needed):
```sql
CREATE POLICY "Public can view artifacts"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'artifacts');
```

## Testing:

1. Click the **Test Recording Flow** button in the app
2. Allow microphone permissions when prompted
3. Click **Start Recording** and speak for 20 seconds
4. After recording stops, check:
   - Console for pause ratio and storage key
   - Supabase Storage → artifacts bucket for the uploaded file
   - Supabase Database → events table for the pause_ratio event
   - Supabase Database → artifacts table for the artifact record

## File Structure in Storage:

Files are organized as:
```
artifacts/
  └── recordings/
      └── [attempt_id]/
          └── [timestamp].webm
```

This structure makes it easy to find all recordings for a specific attempt.