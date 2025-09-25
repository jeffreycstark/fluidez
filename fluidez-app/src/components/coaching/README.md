# Real-time Coaching Intervention UI System

A comprehensive, non-intrusive coaching system that provides intelligent real-time speaking guidance for language learners. Built with React/TypeScript and integrated with the Fluidez advanced fluency analysis engine.

## 🌟 Features

### ✨ Core Components

- **CoachingOverlay** - Smooth, non-intrusive intervention overlays
- **FluencyMetricsDisplay** - Real-time progress feedback with CEFR alignment
- **InterventionManager** - Orchestrates coaching with smart anti-spam logic
- **BreathingGuide** - Calming breathing exercises with visual guidance
- **RhythmIndicator** - Speech rhythm training with audio/visual cues
- **ConfidenceBuilder** - Positive affirmations and motivation system

### 🎯 Key Capabilities

- **CEFR-Aligned Content**: Level-specific coaching messages (A1-C2)
- **Real-time Analysis**: <500ms intervention triggers
- **Smart Timing**: Anti-spam logic with configurable sensitivity
- **Non-intrusive Design**: Maintains recording flow
- **Accessibility**: Full keyboard navigation and screen reader support
- **Progress Tracking**: Session analytics and improvement metrics

## 📚 Architecture

```
src/components/coaching/
├── CoachingContent.ts           # CEFR-aligned content library
├── CoachingOverlay.tsx          # Main intervention overlay
├── FluencyMetricsDisplay.tsx    # Real-time metrics visualization
├── InterventionManager.tsx      # Orchestration and timing logic
├── BreathingGuide.tsx          # Breathing exercise component
├── RhythmIndicator.tsx         # Speech rhythm training
├── ConfidenceBuilder.tsx       # Motivation and affirmations
├── CoachingIntegrationExample.tsx # Integration guide
└── index.ts                    # Main exports
```

## 🚀 Quick Start

### Basic Integration

```tsx
import { InterventionManager } from './components/coaching';

function SpeakingPractice() {
  const [isRecording, setIsRecording] = useState(false);
  const [realtimeState, setRealtimeState] = useState(null);

  return (
    <InterventionManager
      level="B1"
      isRecording={isRecording}
      realtimeState={realtimeState}
      coachingSensitivity="medium"
      sessionProgress={0.3}
      onInterventionStart={(intervention) => {
        console.log('Coaching started:', intervention);
      }}
      onInterventionComplete={(id, outcome) => {
        console.log('Coaching completed:', outcome);
      }}
    />
  );
}
```

### Advanced Integration with State Machine

```tsx
import { useMachine } from '@xstate/react';
import { enhancedSpeakingFlowMachine } from '../machines/enhancedSpeakingFlowMachine';
import { InterventionManager, getRecommendedSensitivity } from './components/coaching';

function EnhancedSpeakingPractice() {
  const [machineState, send] = useMachine(enhancedSpeakingFlowMachine);

  return (
    <InterventionManager
      level={machineState.context.targetLevel}
      isRecording={machineUtils.isRecording(machineState)}
      realtimeState={fluencyAnalyzer.getRealTimeState()}
      coachingSensitivity={getRecommendedSensitivity(level)}
      sessionProgress={calculateProgress(machineState)}
      onInterventionStart={(intervention) => {
        send({ type: 'INTERVENTION_TRIGGERED', trigger: intervention.trigger });
      }}
      onInterventionComplete={(id, outcome) => {
        send({ type: 'COACHING_COMPLETED', interventionId: id });
      }}
    />
  );
}
```

## 🎨 Component Details

### CoachingOverlay

Non-intrusive modal overlay that appears during interventions.

**Key Features:**
- Smooth fade-in/scale animations (300ms)
- Priority-based styling (critical = red, high = orange, etc.)
- Visual coaching exercises (breathing, rhythm, confidence)
- Keyboard shortcuts (Enter, Space, Escape)
- Auto-dismiss for non-critical interventions

**Props:**
```tsx
interface CoachingOverlayProps {
  isVisible: boolean;
  type: CoachingType; // 'pause_reduction' | 'speed_training' | etc.
  level: CEFRLevel;   // 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  priority: 'low' | 'medium' | 'high' | 'critical';
  onComplete: () => void;
  onSkip: () => void;
  onDismiss: () => void;
}
```

### FluencyMetricsDisplay

Real-time visualization of speaking metrics with CEFR targets.

**Metrics Tracked:**
- Speaking Speed (WPM) with level-appropriate ranges
- Pause Ratio with visual progress bars
- Rhythm Consistency with flow indicators
- Achievement badges and improvement areas

**Display Modes:**
- `compact={true}` - Minimal 3-metric display
- `compact={false}` - Full dashboard with summaries

### InterventionManager

Orchestrates the entire coaching system with intelligent timing.

**Anti-spam Logic:**
- Configurable sensitivity (low/medium/high)
- Cooldown periods (15s-60s based on sensitivity)
- Priority-based triggering (critical interventions always show)
- Engagement tracking and effectiveness scoring

**Integration Points:**
- Fluency analyzer real-time state monitoring
- XState machine event coordination
- Recording pause/resume management
- Session analytics and progress tracking

## 🎯 CEFR Content Alignment

### A1-A2 Levels (Beginner)
- **Focus**: Encouragement and basic flow
- **Messages**: "Every word is progress", "Slow and clear is perfect"
- **Interventions**: Low frequency, supportive tone
- **Exercises**: Basic breathing, simple rhythm patterns

### B1-B2 Levels (Intermediate)
- **Focus**: Fluency development and confidence building
- **Messages**: "Reduce pauses", "Connect your ideas"
- **Interventions**: Moderate frequency, skill-focused
- **Exercises**: Flow breathing, natural rhythm patterns

### C1-C2 Levels (Advanced)
- **Focus**: Precision and native-like fluency
- **Messages**: "Polish delivery", "Eliminate hesitations"
- **Interventions**: Higher frequency, detailed feedback
- **Exercises**: Advanced rhythm, confidence mastery

## 🎵 Visual Coaching Components

### BreathingGuide

**Exercise Types:**
- **Calming Breath**: 4-2-6-2 pattern for anxiety
- **Speaking Prep**: 3-1-3-1 energizing pattern
- **Flow Breath**: 4-0-4-0 continuous pattern
- **Confidence Boost**: 5-3-7-2 empowering pattern

**Visual Styles:**
- **Circle**: Expanding/contracting animated circle
- **Bar**: Progress bar with countdown
- **Wave**: Flowing wave with floating indicator

### RhythmIndicator

**Rhythm Patterns:**
- **Basic**: Simple stress-unstress for beginners
- **Natural Flow**: Varied patterns for intermediate
- **Confident Pace**: Strong patterns for advanced
- **Fluent Speech**: Complex native-like patterns

**Visual Types:**
- **Metronome**: Classic pendulum with tempo display
- **Wave**: Flowing visualization with stress peaks
- **Pulse**: Grid of stress/unstress indicators

### ConfidenceBuilder

Level-specific affirmations with guided visualization:

- **A1**: "Every word I speak is progress"
- **B1**: "My fluency grows stronger each day"
- **C1**: "I speak with near-native proficiency"

## 🛠️ Integration Guidelines

### With EnhancedSpeakingFlow

1. **State Machine Events**: Wire coaching events to XState machine
2. **Real-time Monitoring**: Connect fluency analyzer updates
3. **Recording Coordination**: Manage pause/resume during interventions
4. **Session Tracking**: Integrate with existing progress system

### With FluencyAnalyzer

```tsx
// Connect real-time state
useEffect(() => {
  const interval = setInterval(() => {
    const state = fluencyAnalyzer.getRealTimeState();
    setRealtimeState(state);
  }, 100);
  return () => clearInterval(interval);
}, [fluencyAnalyzer]);

// Generate intervention triggers
const triggers = convertAnalysisToTriggers(
  fluencyAnalyzer.getInterventionTriggers()
);
```

## 📊 Performance Metrics

### Response Times
- **Intervention Detection**: <100ms
- **Overlay Animation**: 300ms
- **Visual Exercise Load**: <500ms
- **State Updates**: <50ms

### Token Efficiency
- **Coaching Messages**: Optimized for clarity vs. length
- **Visual Components**: SVG-based, minimal bundle impact
- **State Management**: Efficient React patterns

## ♿ Accessibility Features

### Keyboard Navigation
- **Enter**: Accept/complete intervention
- **Space**: Skip intervention
- **Escape**: Dismiss intervention
- **Tab**: Navigate within overlay

### Screen Reader Support
- ARIA labels and descriptions
- Role definitions (dialog, button, progress)
- Status announcements for metric changes
- Alternative text for visual elements

### Visual Accessibility
- High contrast mode support
- Configurable text sizes
- Motion reduction preferences
- Color-blind friendly indicators

## 🧪 Testing

### Unit Tests
```bash
npm test -- coaching
```

### Integration Tests
```bash
npm run test:integration -- --grep "coaching"
```

### Accessibility Tests
```bash
npm run test:a11y
```

## 🔧 Configuration

### Sensitivity Levels

```typescript
const SENSITIVITY_CONFIG = {
  low: {
    cooldown: 60000,      // 1 minute between interventions
    priorities: ['critical'], // Only critical interventions
    autoClose: 10000      // Auto-close after 10s
  },
  medium: {
    cooldown: 30000,      // 30 seconds
    priorities: ['high', 'critical'],
    autoClose: 8000       // Auto-close after 8s
  },
  high: {
    cooldown: 15000,      // 15 seconds
    priorities: ['medium', 'high', 'critical'],
    autoClose: 6000       // Auto-close after 6s
  }
};
```

### Custom Content

```typescript
// Add custom coaching messages
COACHING_MESSAGES.B1.custom_type = [{
  id: 'custom_message',
  level: 'B1',
  type: 'custom_type',
  title: 'Custom Coaching',
  message: 'Your custom message here',
  suggestions: ['Tip 1', 'Tip 2'],
  duration: 8,
  priority: 'medium'
}];
```

## 📈 Analytics

### Session Tracking
- Total interventions triggered
- Completion rates by type
- Average engagement time
- Effectiveness scores
- User preference patterns

### Metrics Export
```typescript
const sessionSummary = {
  totalTime: sessionDuration,
  interventions: interventionLog,
  completionRate: completedCount / totalCount,
  engagementScore: averageEngagementTime,
  improvements: identifiedImprovements
};
```

## 🤝 Contributing

1. **Component Development**: Follow React/TypeScript patterns
2. **Content Updates**: Maintain CEFR alignment
3. **Accessibility**: Test with screen readers and keyboard-only navigation
4. **Performance**: Keep intervention response times <500ms
5. **Testing**: Include unit tests for all new features

## 📄 License

Part of the Fluidez language learning platform. See main project LICENSE.