# Whisper Worker

Python worker that processes audio transcription jobs using OpenAI's Whisper model (via faster-whisper).

## Features

- 🎙️ **Audio Transcription**: Transcribes audio files using faster-whisper
- 📊 **Metrics Calculation**: Computes WPM, pause ratio, word count
- ⏱️ **Word-level Timing**: Provides timestamps for each word
- 🔄 **Automatic Processing**: Polls for pending jobs continuously
- 🐳 **Docker Support**: Easy deployment with CPU or GPU support
- 📝 **Detailed Logging**: Comprehensive logging for debugging

## Architecture

```
Supabase DB → Worker polls jobs → Download audio → Transcribe → Save results
     ↑                                                              ↓
     └──────────────── Update job status ←─────────────────────────┘
```

## Setup

### 1. Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Edit `.env`:
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
WHISPER_MODEL=small
```

### 2. Docker Setup (Recommended)

#### CPU Version:
```bash
docker-compose up -d
```

#### GPU Version (NVIDIA):
```bash
docker-compose up -d whisper-worker-gpu
```

### 3. Local Development

Install dependencies:
```bash
pip install -r requirements.txt
```

Run worker:
```bash
python worker.py
```

## Whisper Models

| Model  | Parameters | English-only | Multilingual | Required VRAM | Relative Speed |
|--------|------------|--------------|--------------|---------------|----------------|
| tiny   | 39M        | ✓            | ✓            | ~1 GB         | ~32x           |
| base   | 74M        | ✓            | ✓            | ~1 GB         | ~16x           |
| small  | 244M       | ✓            | ✓            | ~2 GB         | ~6x            |
| medium | 769M       | ✓            | ✓            | ~5 GB         | ~2x            |
| large  | 1550M      | ✗            | ✓            | ~10 GB        | 1x             |

## Processing Flow

1. **Job Polling**: Worker polls `processing_jobs` table for `kind='audio'` and `status='pending'`
2. **Download**: Downloads audio file from Supabase Storage
3. **Transcription**: Processes with faster-whisper, extracting:
   - Full transcript
   - Word-level timestamps
   - Segment boundaries
   - Language detection
4. **Metrics**: Calculates:
   - WPM (Words Per Minute)
   - Pause ratio
   - Total word count
5. **Storage**: Saves results to:
   - `events` table with full transcription data
   - `processing_jobs.result` with summary

## Output Format

### Events Table Entry:
```json
{
  "type": "transcription_completed",
  "payload": {
    "transcript": "Full transcribed text...",
    "wpm": 120,
    "pause_ratio": 0.35,
    "word_count": 150,
    "duration": 75.5,
    "language": "en",
    "words": [
      {
        "word": "Hello",
        "start": 0.5,
        "end": 0.9,
        "confidence": 0.95
      }
    ],
    "segments": [
      {
        "text": "Segment text",
        "start": 0.0,
        "end": 5.2
      }
    ]
  }
}
```

## Monitoring

View logs:
```bash
docker-compose logs -f whisper-worker
```

Check job status in Supabase:
```sql
-- View pending jobs
SELECT * FROM processing_jobs
WHERE kind = 'audio' AND status = 'pending'
ORDER BY created_at;

-- View recent completions
SELECT * FROM processing_jobs
WHERE kind = 'audio' AND status = 'completed'
ORDER BY completed_at DESC
LIMIT 10;

-- Check transcription events
SELECT * FROM events
WHERE type = 'transcription_completed'
ORDER BY created_at DESC
LIMIT 5;
```

## Performance Tuning

### CPU Optimization:
- Use `int8` compute type for better CPU performance
- Consider `tiny` or `base` model for faster processing
- Increase `BATCH_SIZE` if you have multiple CPU cores

### GPU Optimization:
- Use `float16` compute type
- Can handle larger models (medium, large)
- Increase `BATCH_SIZE` based on VRAM

### Memory Management:
- Word/segment limits prevent huge payloads
- Temp files are cleaned up after processing
- Model is loaded once and reused

## Troubleshooting

### Worker not processing jobs:
1. Check Supabase credentials
2. Verify network connectivity
3. Check Docker logs: `docker-compose logs`

### Out of memory:
1. Use smaller model
2. Reduce batch size
3. Increase Docker memory limit

### Slow processing:
1. Consider GPU version
2. Use smaller model
3. Optimize compute type

## Development

### Adding new features:
1. Modify `worker.py`
2. Test locally: `python worker.py`
3. Rebuild Docker: `docker-compose build`
4. Deploy: `docker-compose up -d`

### Testing with sample audio:
```python
# Upload test audio
from lib.signedUpload import signedUpload

await signedUpload(
    audioFile,
    'test/audio.webm',
    {
        attemptId: 'test-123',
        kind: 'audio'
    }
)
# Job will be picked up and processed automatically
```