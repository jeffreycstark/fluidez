# Enhanced Speaking Flow Integration Guide

This document provides comprehensive guidance for integrating and using the Enhanced Speaking Flow system in the Fluidez application.

## Overview

The Enhanced Speaking Flow is a sophisticated state machine-based system that provides:

- **Multi-phase Assessment**: Warmup → Practice → Real-time Coaching → Assessment → Results
- **Real-time Coaching**: Intelligent interventions based on fluency analysis
- **CEFR Alignment**: Professional language level assessment and coaching
- **Progress Tracking**: Session-to-session improvement analytics
- **Graceful Degradation**: Fallback to basic recording if advanced features fail

## Architecture

### Core Components

1. **EnhancedSpeakingFlowMachine** - XState machine managing session flow
2. **EnhancedSpeakingFlowActions** - Integration actions for external systems
3. **EnhancedSpeakingFlow** - React component providing complete UI
4. **FluencyAnalyzer Integration** - Real-time speech analysis
5. **CEFREngine Integration** - Language level assessment

### State Flow

```
idle → initializing → introduction → warmup → practice[1-3] → assessment → results → complete
           ↓                          ↓         ↓
      [fallback]              [real-time coaching interventions]
```

## Basic Integration

### 1. Simple Usage

```tsx
import { EnhancedSpeakingFlow } from '../components/EnhancedSpeakingFlow';

function MyComponent() {
  return (
    <EnhancedSpeakingFlow
      learnerId="user123"
      targetLevel="B2"
      onComplete={(results) => {
        console.log('Assessment completed:', results);
      }}
      onExit={() => {
        // Handle user exit
      }}
    />
  );
}
```

### 2. Custom Machine Usage

```tsx
import { createEnhancedSpeakingFlowService, machineUtils } from '../machines/enhancedSpeakingFlowMachine';
import { createFluencyAnalyzer } from '../lib/fluencyAnalysis';

function AdvancedIntegration() {
  const fluencyAnalyzer = createFluencyAnalyzer();

  const service = createEnhancedSpeakingFlowService({
    fluencyAnalyzer,
    coachingSensitivity: 'high',
    enableAnalysis: true
  });

  service.start();

  // Start session
  service.send({
    type: 'START_SESSION',
    attemptId: 'session-123',
    learnerId: 'user456',
    targetLevel: 'C1'
  });

  return null; // Your UI implementation
}
```

## Configuration Options

### Coaching Sensitivity

```tsx
// Low sensitivity - fewer interventions, higher thresholds
coachingSensitivity: 'low'

// Medium sensitivity - balanced coaching (default)
coachingSensitivity: 'medium'

// High sensitivity - more frequent coaching, lower thresholds
coachingSensitivity: 'high'
```

### Feature Toggles

```tsx
const options = {
  enableAnalysis: true,        // Enable real-time fluency analysis
  fluencyAnalyzer: analyzer,   // Custom analyzer instance
  coachingSensitivity: 'medium'
};
```

## Advanced Features

### Real-time Coaching Integration

```tsx
import { setupRealTimeFluencyIntegration } from '../machines/enhancedSpeakingFlowActions';

// In your recording component
useEffect(() => {
  if (audioContext && analyser && machineService) {
    setupRealTimeFluencyIntegration(
      fluencyAnalyzer,
      audioContext,
      analyser,
      machineService
    );
  }
}, [audioContext, analyser, machineService]);
```

### Custom Coaching Interventions

```tsx
// Send custom intervention
service.send({
  type: 'INTERVENTION_TRIGGERED',
  trigger: {
    type: 'pause_reduction',
    priority: 9,
    message: 'Custom coaching message',
    suggested_exercises: [
      'Try speaking in longer phrases',
      'Practice breath control'
    ],
    trigger_threshold: 0.35,
    current_value: 0.45
  },
  phase: 'practice2'
});
```

### Progress Tracking

```tsx
// Access session analytics
const analytics = state.context.sessionAnalytics;

console.log({
  totalRecordingTime: analytics.totalRecordingTime,
  interventionCount: analytics.interventionCount,
  mostCommonIssue: analytics.mostCommonIssue,
  achievements: analytics.achievements,
  recommendations: analytics.nextSessionRecommendations
});
```

## Database Integration

### Session Persistence

The system automatically integrates with the existing Supabase schema:

```sql
-- Attempts table stores session metadata
INSERT INTO attempts (learner_id, started_at, meta)
VALUES ($1, $2, $3);

-- Events table stores real-time session data
INSERT INTO events (attempt_id, t, type, payload)
VALUES ($1, $2, 'intervention_triggered', $3);

-- Artifacts table stores audio recordings
INSERT INTO artifacts (attempt_id, kind, storage_key)
VALUES ($1, 'audio_recording', $2);
```

### Custom Event Logging

```tsx
import { logEvent } from '../lib/supabase';

// Log custom events
await logEvent(attemptId, 'coaching_effectiveness', {
  intervention_type: 'pause_reduction',
  user_response: 'completed',
  improvement_score: 0.8
});
```

## Error Handling

### Graceful Degradation

The system automatically falls back to basic recording mode when:

- Fluency analyzer initialization fails
- Audio analysis encounters errors
- Network connectivity issues occur
- More than 3 errors occur in a session

```tsx
// Check if in fallback mode
if (state.context.fallbackMode) {
  console.log('Running in fallback mode');
  // Show simplified UI
}
```

### Custom Error Handling

```tsx
// Handle specific errors
service.onTransition((state) => {
  if (state.matches('error')) {
    const errors = state.context.errors;
    console.error('Session errors:', errors);

    // Custom error handling logic
    if (errors.some(e => e.includes('microphone'))) {
      showMicrophonePermissionDialog();
    }
  }
});
```

## Testing

### Unit Tests

```tsx
import { enhancedSpeakingFlowMachine } from '../machines/enhancedSpeakingFlowMachine';
import { interpret } from 'xstate';

test('should progress through phases correctly', () => {
  const service = interpret(enhancedSpeakingFlowMachine);
  service.start();

  service.send({ type: 'START_SESSION', attemptId: 'test', learnerId: 'test' });
  expect(service.state.matches('initializing')).toBe(true);

  service.send({ type: 'INITIALIZE_COMPLETE', currentLevel: 'B1' });
  expect(service.state.matches('introduction')).toBe(true);
});
```

### Integration Tests

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EnhancedSpeakingFlow } from '../EnhancedSpeakingFlow';

test('should complete full assessment flow', async () => {
  const onComplete = jest.fn();

  render(
    <EnhancedSpeakingFlow
      learnerId="test"
      onComplete={onComplete}
    />
  );

  // Simulate user interactions
  fireEvent.click(screen.getByText('Start Assessment'));

  // Test would continue through full flow
  await waitFor(() => {
    expect(onComplete).toHaveBeenCalled();
  });
});
```

## Performance Optimization

### Memory Management

```tsx
// Cleanup on component unmount
useEffect(() => {
  return () => {
    if (fluencyAnalyzer) {
      fluencyAnalyzer.stopRealTimeAnalysis();
    }
    if (service) {
      service.stop();
    }
  };
}, []);
```

### Real-time Analysis Optimization

```tsx
// Configure analysis buffer size
const fluencyAnalyzer = createFluencyAnalyzer({
  bufferSize: 1024,        // Smaller buffer for faster analysis
  analysisInterval: 100,   // Analysis frequency in ms
  enableDeepAnalysis: false // Disable complex analysis for speed
});
```

## Customization Examples

### Custom Coaching Content

```tsx
const customCoachingContent = {
  pause_reduction: {
    title: 'Improve Flow',
    message: 'Try to speak more continuously',
    exercises: [
      'Practice reading aloud without pauses',
      'Use breathing techniques between sentences'
    ]
  },
  speed_training: {
    title: 'Speaking Speed',
    message: 'Adjust your speaking pace',
    exercises: [
      'Practice tongue twisters',
      'Record yourself at different speeds'
    ]
  }
};
```

### Custom Phase Configuration

```tsx
const customPhaseDurations = {
  warmup: 30,      // Extended warmup
  practice1: 90,   // Longer first practice
  practice2: 90,   // Longer second practice
  practice3: 120,  // Extended final practice
  assessment: 180  // Extended assessment
};
```

### Custom Progress Tracking

```tsx
const trackCustomProgress = (context) => {
  const customMetrics = {
    fluencyImprovement: calculateFluencyImprovement(context),
    coachingEffectiveness: calculateCoachingEffectiveness(context),
    sessionConsistency: calculateConsistency(context),
    learningVelocity: calculateVelocity(context)
  };

  return customMetrics;
};
```

## Troubleshooting

### Common Issues

1. **Fluency Analyzer Not Working**
   ```tsx
   // Check if analyzer is properly initialized
   if (!fluencyAnalyzer) {
     console.error('Fluency analyzer not available');
     // Fall back to basic recording
   }
   ```

2. **Real-time Analysis Lag**
   ```tsx
   // Reduce analysis frequency
   const options = {
     analysisInterval: 200, // Increase to 200ms
     bufferSize: 512       // Reduce buffer size
   };
   ```

3. **Memory Leaks in Long Sessions**
   ```tsx
   // Clear analysis buffers periodically
   useEffect(() => {
     const cleanup = setInterval(() => {
       fluencyAnalyzer?.clearBuffers();
     }, 60000); // Every minute

     return () => clearInterval(cleanup);
   }, []);
   ```

4. **State Machine Stuck**
   ```tsx
   // Debug state machine issues
   service.onTransition((state, event) => {
     console.log('State:', state.value, 'Event:', event.type);
   });
   ```

### Debug Mode

```tsx
// Enable debug logging
const service = createEnhancedSpeakingFlowService({
  debug: process.env.NODE_ENV === 'development'
});

// Or set debug flag globally
window.__ENHANCED_SPEAKING_DEBUG__ = true;
```

## Migration from Basic Speaking Flow

### Step 1: Update Imports
```tsx
// Old
import { speakingFlowMachine } from './machines/speakingFlowMachine';

// New
import { enhancedSpeakingFlowMachine } from './machines/enhancedSpeakingFlowMachine';
```

### Step 2: Update Context Structure
```tsx
// Old context
interface SpeakingFlowContext {
  pauseRatio?: number;
  attemptId?: string;
  recordings: Array<{stage: string; pauseRatio: number; storageKey: string;}>;
}

// New context includes much more data
interface EnhancedSpeakingContext {
  // ... see full interface in machine file
}
```

### Step 3: Update Event Handling
```tsx
// Old events
type SpeakingFlowEvent =
  | { type: 'START' }
  | { type: 'BEGIN_RECORDING' }
  | { type: 'RECORDING_COMPLETE'; pauseRatio: number; storageKey: string };

// New events include coaching and analysis
type EnhancedSpeakingEvent =
  | { type: 'START_SESSION'; attemptId: string; learnerId: string }
  | { type: 'INTERVENTION_TRIGGERED'; trigger: InterventionTrigger }
  // ... many more events
```

### Step 4: Backward Compatibility
```tsx
// Wrapper for backward compatibility
export function createBasicSpeakingFlow() {
  return createEnhancedSpeakingFlowService({
    enableAnalysis: false,
    coachingSensitivity: 'low'
  });
}
```

## Best Practices

1. **Always handle errors gracefully**
2. **Use fallback mode for critical paths**
3. **Monitor performance in production**
4. **Test with various audio conditions**
5. **Validate CEFR assessments against known benchmarks**
6. **Provide clear user feedback during coaching**
7. **Respect user preferences for coaching frequency**

## Support and Troubleshooting

For issues with the Enhanced Speaking Flow system:

1. Check browser console for errors
2. Verify microphone permissions
3. Test with fallback mode enabled
4. Review state machine transitions in development
5. Validate fluency analyzer initialization
6. Check network connectivity for realtime features

The system is designed to be robust and provide a good experience even when some features are unavailable.