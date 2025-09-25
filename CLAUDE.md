# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Fluidez is a language assessment platform with adaptive learning flows, implementing real-time speech analysis and NLP-driven interventions. The architecture combines React/TypeScript frontend with XState for complex flow control, Supabase for backend services, and Python workers for ML processing.

## Project Structure

The repository has two main development contexts:
- **Root level**: Contains legacy/prototype code and Python workers
- **fluidez-app/**: Main React application (active development)

**Important**: Most frontend development happens in `fluidez-app/` directory, not the root `src/` directory.

## Core Commands

### Frontend Development (Main App)
```bash
cd fluidez-app       # Navigate to main app directory
npm install          # Install dependencies
npm run dev          # Start Vite dev server (http://localhost:5173)
npm run build        # Build for production (tsc -b && vite build)
npm run lint         # Run ESLint on TypeScript/React files
npm run preview      # Preview production build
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

### Development Workflow
**Always work in `fluidez-app/` for frontend changes unless explicitly modifying legacy/prototype code.**

## Architecture

### State Management (XState)
The application uses XState v5 machines for complex flow orchestration:

- **`fluidez-app/src/machines/adaptiveSpeakingMachine.ts`**: Core adaptive learning flow that responds to NLP metrics in real-time
  - Monitors speech patterns and triggers interventions (e.g., synonym nudges when words repeated 3+ times)
  - States: idle → intro → initialRecording → processingMetrics → evaluatingRules → adaptiveItem/synonymNudge → mainPractice → summary
  - Global event handlers for real-time triggers (TRIGGER_GOOD_SYNONYMS, TRIGGER_SYNONYM_NUDGE)
  - Uses XState v5 syntax with createMachine and assign actions

### Real-time Subscriptions
The `fluidez-app/src/lib/realtimeSubscription.ts` manages Supabase Realtime channels:
- Subscribes to `events` table INSERT operations filtered by `attempt_id`
- Processes NLP metrics events to trigger XState transitions
- Singleton pattern with automatic cleanup via `RealtimeSubscriptionManager`
- Provides React hook `useRealtimeMetrics` for component integration

### Adaptive Rules Engine
`fluidez-app/src/lib/adaptiveRules.ts` implements a priority-based rule system:
- Rules evaluate NLP metrics (TTR, pause ratio, word frequency)
- Each rule has conditions, actions, and priorities (higher number = higher priority)
- Generates adaptive learning items based on triggered rules
- Special rules for common words like "good" and "very" repetition
- Uses priority system to determine which interventions to show first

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
- **Client initialization**: `fluidez-app/src/lib/supabase.ts` exports configured client
- **Real-time**: Use `RealtimeSubscriptionManager` for channel management
- **Storage**: Audio files go to 'artifacts' bucket via signed URLs
- **Edge Functions**: `supabase/functions/sign-upload` handles secure uploads
- **Dependencies**: Uses @supabase/supabase-js v2.57.4 with React Query for caching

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
1. Create XState machine in `fluidez-app/src/machines/`
2. Create main component in `fluidez-app/src/components/`
3. Add route in `fluidez-app/src/App.tsx`
4. If ML processing needed, extend Python worker in `workers/whisper-worker/`
5. Add database migrations if new tables needed in SQL files at project root

### Technology Stack
- **Frontend**: React 19.1.1, TypeScript 5.8.3, Vite 7.1.2
- **State Management**: XState 5.21.0 with @xstate/react 6.0.0
- **Routing**: React Router DOM 7.9.1
- **HTTP Client**: Axios 1.12.2 with @tanstack/react-query 5.89.0
- **Backend**: Supabase with real-time subscriptions
- **ML Processing**: Python with faster-whisper, managed via uv package manager

### Testing Adaptive Triggers
The system includes test hints for development:
- Say "good" 3+ times to trigger synonym nudge
- Mock NLP metrics are generated for testing without backend
- Debug panel shows real-time state and metrics

## Environment Setup

### Required Environment Variables
```bash
# Frontend (.env in fluidez-app/)
VITE_SUPABASE_URL=https://[project].supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...

# Python Worker (.env in workers/whisper-worker/)
SUPABASE_URL=https://[project].supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # Service role for admin access
WHISPER_MODEL=small  # tiny|base|small|medium|large
```

### File Structure Context
```
fluidez/
├── fluidez-app/                    # Main React application
│   ├── src/
│   │   ├── machines/              # XState machines
│   │   ├── components/            # React components
│   │   ├── lib/                   # Utility libraries
│   │   └── App.tsx               # Main app component
│   ├── package.json              # Frontend dependencies
│   └── .env                      # Frontend environment variables
├── workers/whisper-worker/        # Python ML processing
│   ├── worker.py                 # Main worker script
│   ├── pyproject.toml           # Python dependencies
│   └── .env                     # Worker environment variables
├── src/                          # Legacy/prototype code (avoid editing)
├── database_schema.sql           # Database setup
├── CLAUDE.md                     # This file
└── package.json                  # Root package.json (legacy)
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