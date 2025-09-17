# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Fluidez is a language assessment platform with adaptive learning flows, implementing real-time speech analysis and NLP-driven interventions. The architecture combines React/TypeScript frontend with XState for complex flow control, Supabase for backend services, and Python workers for ML processing.

## Core Commands

### Frontend Development
```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server (http://localhost:5173)
npm run build        # Build for production
npm run lint         # Run ESLint on TypeScript/React files
npm run typecheck    # Type-check without emitting
```

### Python Development (Whisper Worker)
```bash
cd workers/whisper-worker

# Using uv (preferred - 10-100x faster than pip)
uv sync              # Install dependencies and create .venv
uv run python worker.py  # Run the worker
uv run ruff check . # Run linting
uv run ruff format  # Format code
uv run mypy worker.py  # Type-check Python

# Docker deployment
docker-compose up -d  # Run CPU version
docker-compose up -d whisper-worker-gpu  # Run GPU version
```

## Architecture

### State Management (XState)
The application uses XState machines for complex flow orchestration:

- **`adaptiveSpeakingMachine.ts`**: Core adaptive learning flow that responds to NLP metrics in real-time
  - Monitors speech patterns and triggers interventions (e.g., synonym nudges when words repeated 3+ times)
  - States: idle → intro → initialRecording → processingMetrics → evaluatingRules → adaptiveItem/synonymNudge → mainPractice → summary
  - Global event handlers for real-time triggers (TRIGGER_GOOD_SYNONYMS, TRIGGER_SYNONYM_NUDGE)

### Real-time Subscriptions
The `realtimeSubscription.ts` manages Supabase Realtime channels:
- Subscribes to `events` table INSERT operations filtered by `attempt_id`
- Processes NLP metrics events to trigger XState transitions
- Singleton pattern with automatic cleanup

### Adaptive Rules Engine
`adaptiveRules.ts` implements a priority-based rule system:
- Rules evaluate NLP metrics (TTR, pause ratio, word frequency)
- Each rule has conditions, actions, and priorities
- Generates adaptive learning items based on triggered rules

### Database Schema

Key tables and their relationships:
```sql
attempts (id, learner_id, started_at, finished_at, meta)
  ↓ has many
events (attempt_id, t, type, payload)  # Real-time metrics stream
  ↓ references
items (id, type, content, difficulty)   # Learning content
  ↓ generates
artifacts (attempt_id, kind, storage_key)  # Audio/scan files

processing_jobs (id, path, status, result)  # Async job queue
```

### Component Communication Flow
```
User Action → React Component → XState Machine → Supabase DB
                    ↑                                ↓
            Realtime Subscription ← NLP Metrics ← Python Worker
```

### Python Worker Architecture
The Whisper worker (`workers/whisper-worker/worker.py`) implements:
1. Polls `processing_jobs` table for pending audio tasks
2. Downloads audio from Supabase Storage
3. Transcribes using faster-whisper model
4. Calculates metrics (WPM, pause ratio, word timings)
5. Saves to `events` table triggering real-time updates

## Key Implementation Patterns

### Supabase Integration
- **Client initialization**: `src/lib/supabase.ts` exports configured client
- **Real-time**: Use `RealtimeSubscriptionManager` for channel management
- **Storage**: Audio files go to 'artifacts' bucket via signed URLs
- **Edge Functions**: `supabase/functions/sign-upload` handles secure uploads

### Adaptive Interventions
When implementing new adaptive rules:
1. Add rule to `adaptiveRules` array with condition and priority
2. Create corresponding XState event handler in machine
3. Implement UI component for intervention
4. Wire up real-time trigger in `AdaptiveSpeakingFlow`

### Audio Processing Pipeline
```typescript
// Frontend: Record → Calculate pause ratio → Upload
const recorder = new EnhancedRecorder({ 
  attemptId, duration: 20,
  onComplete: (pauseRatio, storageKey) => {...}
})

// Backend: Process → Transcribe → Emit metrics
// Worker automatically picks up and processes
```

## Development Workflow

### Adding New Assessment Module
1. Create XState machine in `src/machines/`
2. Create main component in `src/components/`
3. Add route in `src/App.tsx`
4. If ML processing needed, extend Python worker
5. Add database migrations if new tables needed

### Testing Adaptive Triggers
The system includes test hints for development:
- Say "good" 3+ times to trigger synonym nudge
- Mock NLP metrics are generated for testing without backend
- Debug panel shows real-time state and metrics

## Environment Setup

### Required Environment Variables
```bash
# Frontend (.env)
VITE_SUPABASE_URL=https://[project].supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...

# Python Worker (.env)
SUPABASE_URL=https://[project].supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # Service role for admin access
WHISPER_MODEL=small  # tiny|base|small|medium|large
```

### Supabase Setup
1. Run `database_schema.sql` in SQL editor
2. Create storage buckets: 'artifacts', 'audio-recordings', 'scans'
3. Deploy Edge Functions from `supabase/functions/`
4. Enable Realtime on `events` table

## Performance Considerations

- **Real-time subscriptions**: Use singleton manager to prevent duplicate channels
- **Audio processing**: Limit word arrays to 500 items to avoid huge payloads
- **XState machines**: Keep context minimal, derive computed values
- **Python worker**: Use batch processing, clean temp files immediately
- **Frontend bundles**: Code-split by route with React.lazy()