# Supabase Edge Functions

## Setup

1. Install Supabase CLI:
```bash
npm install -g supabase
```

2. Login to Supabase:
```bash
supabase login
```

3. Link your project:
```bash
supabase link --project-ref your-project-ref
```

## Deploy Edge Functions

Deploy the sign-upload function:
```bash
supabase functions deploy sign-upload
```

## Environment Variables

The Edge Function uses the following environment variables (automatically available):
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Service role key for admin operations
- `SUPABASE_ANON_KEY`: Anonymous key for public operations

## Testing Locally

1. Start local Supabase:
```bash
supabase start
```

2. Serve functions locally:
```bash
supabase functions serve
```

3. Test the function:
```bash
curl -X POST http://localhost:54321/functions/v1/sign-upload \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "path": "test/file.jpg",
    "contentType": "image/jpeg",
    "attemptId": "test-attempt-123",
    "kind": "scan"
  }'
```

## Function: sign-upload

### Purpose
Generates signed upload URLs for secure file uploads and creates processing job entries.

### Request
```typescript
POST /functions/v1/sign-upload
Headers:
  - Authorization: Bearer <user-token>
  - Content-Type: application/json

Body:
{
  "path": string,           // Storage path for the file
  "contentType": string,    // MIME type (optional)
  "attemptId": string,      // Associated attempt ID
  "itemId": string,         // Associated item ID (optional)
  "kind": "audio" | "scan" | "ocr_text"  // Type of artifact
}
```

### Response
```typescript
{
  "signedUrl": string,      // Signed URL for upload
  "token": string,          // Upload token
  "path": string,           // Storage path
  "jobId": string | null,   // Processing job ID
  "expiresIn": number       // Expiration time in seconds
}
```

### Usage in Frontend
```typescript
import { signedUpload } from './lib/signedUpload';

const { path, jobId } = await signedUpload(
  file,
  'recordings/attempt-123/audio.webm',
  {
    attemptId: 'attempt-123',
    itemId: 'item-456',
    kind: 'audio'
  }
);
```

## Security

- All requests require authentication via Bearer token
- Path validation prevents directory traversal attacks
- Signed URLs expire after 60 seconds
- RLS policies control access to processing_jobs table
- Service role key is only available in Edge Function environment