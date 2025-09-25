/**
 * Coaching System Index
 *
 * Main exports for the real-time coaching intervention UI system.
 */

export { CoachingOverlay } from './CoachingOverlay';
export type { CoachingOverlayProps } from './CoachingOverlay';

export { FluencyMetricsDisplay } from './FluencyMetricsDisplay';
export type { FluencyMetricsDisplayProps } from './FluencyMetricsDisplay';

export { InterventionManager } from './InterventionManager';
export type {
  InterventionManagerProps,
  CoachingIntervention,
  InterventionOutcome
} from './InterventionManager';

export { BreathingGuide } from './BreathingGuide';
export type { BreathingGuideProps } from './BreathingGuide';

export { RhythmIndicator } from './RhythmIndicator';
export type { RhythmIndicatorProps } from './RhythmIndicator';

export { ConfidenceBuilder } from './ConfidenceBuilder';
export type { ConfidenceBuilderProps } from './ConfidenceBuilder';

export {
  CoachingContentManager,
  COACHING_MESSAGES,
  BREATHING_EXERCISES,
  RHYTHM_GUIDES
} from './CoachingContent';
export type {
  CoachingMessage,
  BreathingExercise,
  RhythmGuide
} from './CoachingContent';

// Utility functions for integration
export const createCoachingSession = (level: string, sensitivity: string) => ({
  level: level as any,
  sensitivity: sensitivity as any,
  sessionStart: Date.now(),
  interventions: [] as any[]
});

export const getRecommendedSensitivity = (level: string): 'low' | 'medium' | 'high' => {
  switch (level) {
    case 'A1':
    case 'A2':
      return 'low'; // Less interruptions for beginners
    case 'B1':
    case 'B2':
      return 'medium'; // Balanced coaching
    case 'C1':
    case 'C2':
      return 'high'; // More detailed feedback for advanced
    default:
      return 'medium';
  }
};