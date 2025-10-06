/**
 * Integration helpers for advanced fluency analysis with existing systems
 *
 * Provides seamless integration with XState machines, adaptive rules, and CEFR engine
 */

import type { FluencyMetrics, InterventionTrigger, FluencyLevel } from './fluencyAnalysis';
import type { NLPMetrics } from './realtimeSubscription';
import type { CEFRLevel } from './cefrEngine';
import { CEFREngine } from './cefrEngine';
import type { AdaptiveRule, AdaptiveItem } from './adaptiveRules';

/**
 * Enhanced NLP metrics that include fluency analysis
 */
export interface EnhancedNLPMetrics extends NLPMetrics {
  // Enhanced fluency metrics
  fluency_score?: number;
  predicted_cefr_level?: CEFRLevel;
  fluency_level?: FluencyLevel;

  // Advanced pause analysis
  pause_frequency?: number; // pauses per minute
  avg_pause_length?: number;
  max_pause_length?: number;

  // Speech rhythm and flow
  rhythm_consistency?: number;
  flow_score?: number;
  speech_segments_count?: number;

  // Disfluency metrics
  disfluency_rate?: number; // per minute
  disfluency_types?: string[];

  // Real-time coaching
  intervention_needed?: boolean;
  intervention_type?: string;
  coaching_message?: string;
}

/**
 * Convert fluency metrics to enhanced NLP metrics for existing systems
 */
export function fluencyToNLPMetrics(
  fluencyMetrics: FluencyMetrics,
  baseMetrics?: Partial<NLPMetrics>
): EnhancedNLPMetrics {
  return {
    // Base NLP metrics (preserve existing data)
    ttr: baseMetrics?.ttr || 0.4,
    repeated_words: baseMetrics?.repeated_words || [],
    word_frequency: baseMetrics?.word_frequency || {},
    vocabulary_diversity: baseMetrics?.vocabulary_diversity || 0.5,

    // Legacy compatibility
    pause_ratio: fluencyMetrics.pause_ratio,
    wpm: fluencyMetrics.words_per_minute,

    // Enhanced fluency data
    fluency_score: fluencyMetrics.overall_fluency_score,
    predicted_cefr_level: fluencyMetrics.predicted_cefr_level,
    fluency_level: fluencyMetrics.fluency_level,

    pause_frequency: fluencyMetrics.pause_frequency_per_minute,
    avg_pause_length: fluencyMetrics.avg_pause_length,
    max_pause_length: fluencyMetrics.max_pause_length,

    rhythm_consistency: fluencyMetrics.rhythm_analysis.consistency,
    flow_score: fluencyMetrics.flow_score,
    speech_segments_count: fluencyMetrics.speech_segments.length,

    disfluency_rate: fluencyMetrics.disfluency_rate,
    disfluency_types: fluencyMetrics.disfluency_events.map(d => d.type),

    // Coaching integration
    intervention_needed: fluencyMetrics.intervention_triggers.length > 0,
    intervention_type: fluencyMetrics.intervention_triggers[0]?.type,
    coaching_message: fluencyMetrics.intervention_triggers[0]?.message
  };
}

/**
 * Advanced fluency-based adaptive rules
 * Extends existing adaptive rules with sophisticated fluency analysis
 */
export const fluencyAdaptiveRules: AdaptiveRule[] = [
  {
    id: 'severe_disfluency',
    name: 'Severe Disfluency Pattern',
    description: 'High disfluency rate indicating need for focused practice',
    condition: (metrics: EnhancedNLPMetrics) =>
      (metrics.disfluency_rate || 0) > 8 && (metrics.fluency_score || 1) < 0.4,
    action: 'TRIGGER_FLUENCY_INTENSIVE',
    priority: 15,
    payload: {
      reason: 'High disfluency detected - intensive fluency training recommended',
      severity: 'high',
      focus_areas: ['pause_reduction', 'rhythm_practice']
    }
  },

  {
    id: 'rhythm_inconsistency',
    name: 'Poor Speech Rhythm',
    description: 'Inconsistent speech rhythm affecting natural flow',
    condition: (metrics: EnhancedNLPMetrics) =>
      (metrics.rhythm_consistency || 1) < 0.3 && (metrics.wpm || 0) > 80,
    action: 'TRIGGER_RHYTHM_COACHING',
    priority: 12,
    payload: {
      reason: 'Speech rhythm needs improvement for natural flow',
      exercises: ['metronome_practice', 'shadow_speaking', 'stress_timing']
    }
  },

  {
    id: 'excessive_pauses',
    name: 'Excessive Pause Pattern',
    description: 'Too many pauses disrupting speech flow',
    condition: (metrics: EnhancedNLPMetrics) =>
      (metrics.pause_frequency || 0) > 25 && (metrics.avg_pause_length || 0) > 1.5,
    action: 'TRIGGER_CONTINUOUS_SPEECH',
    priority: 11,
    payload: {
      reason: 'Too many long pauses - practice continuous speech flow',
      target_pause_frequency: 15,
      current_pause_frequency: (metrics: EnhancedNLPMetrics) => metrics.pause_frequency
    }
  },

  {
    id: 'flow_disruption',
    name: 'Poor Speech Flow',
    description: 'Low flow score indicating choppy speech patterns',
    condition: (metrics: EnhancedNLPMetrics) =>
      (metrics.flow_score || 1) < 0.4 && (metrics.speech_segments_count || 0) > 15,
    action: 'TRIGGER_FLOW_PRACTICE',
    priority: 10,
    payload: {
      reason: 'Speech flow is choppy - practice smoother transitions',
      techniques: ['phrase_grouping', 'breath_control', 'linking_sounds']
    }
  },

  {
    id: 'cefr_fluency_mismatch',
    name: 'CEFR Level Fluency Gap',
    description: 'Fluency below expected CEFR level',
    condition: (metrics: EnhancedNLPMetrics, context?: { target_level?: CEFRLevel }) => {
      if (!context?.target_level || !metrics.predicted_cefr_level) return false;

      const targetValue = CEFREngine.levelToScore(context.target_level);
      const currentValue = CEFREngine.levelToScore(metrics.predicted_cefr_level);

      return targetValue - currentValue > 0.2; // Significant gap
    },
    action: 'TRIGGER_LEVEL_SPECIFIC_FLUENCY',
    priority: 13,
    payload: (metrics: EnhancedNLPMetrics, context?: { target_level?: CEFRLevel }) => ({
      reason: `Fluency (${metrics.predicted_cefr_level}) below target (${context?.target_level})`,
      current_level: metrics.predicted_cefr_level,
      target_level: context?.target_level,
      improvement_plan: 'level_specific_practice'
    })
  },

  {
    id: 'real_time_intervention',
    name: 'Real-time Coaching Trigger',
    description: 'Immediate intervention needed during recording',
    condition: (metrics: EnhancedNLPMetrics) =>
      metrics.intervention_needed === true,
    action: 'TRIGGER_REAL_TIME_COACHING',
    priority: 20, // Highest priority for real-time
    payload: (metrics: EnhancedNLPMetrics) => ({
      reason: metrics.coaching_message,
      intervention_type: metrics.intervention_type,
      immediate: true
    })
  }
];

/**
 * Generate CEFR-specific fluency coaching items
 */
export function generateFluencyCoachingItems(
  fluencyMetrics: FluencyMetrics,
  targetLevel: CEFRLevel
): AdaptiveItem[] {
  const items: AdaptiveItem[] = [];
  const triggers = fluencyMetrics.intervention_triggers;

  triggers.forEach((trigger, index) => {
    switch (trigger.type) {
      case 'pause_reduction':
        items.push({
          id: `pause_reduction_${index}`,
          type: 'fluency_practice',
          content: {
            title: 'Reduce Pause Frequency',
            message: trigger.message,
            level: targetLevel,
            exercises: [
              {
                type: 'continuous_reading',
                instruction: 'Read this text aloud with minimal pauses',
                target: 'Reduce pauses by 30%',
                difficulty: getCEFRDifficulty(targetLevel)
              },
              {
                type: 'breath_control',
                instruction: 'Practice breathing at natural phrase boundaries',
                target: 'Maintain steady airflow',
                difficulty: getCEFRDifficulty(targetLevel)
              }
            ],
            metrics: {
              current_value: trigger.current_value,
              target_value: trigger.trigger_threshold,
              improvement_needed: (trigger.current_value - trigger.trigger_threshold) * 100
            }
          },
          reason: 'Excessive pause frequency detected'
        });
        break;

      case 'speed_training':
        items.push({
          id: `speed_training_${index}`,
          type: 'fluency_practice',
          content: {
            title: 'Speaking Rate Practice',
            message: trigger.message,
            level: targetLevel,
            exercises: [
              {
                type: 'rate_building',
                instruction: 'Gradually increase speaking speed while maintaining clarity',
                target: `Reach ${Math.round(trigger.trigger_threshold)} WPM`,
                current: `Current: ${Math.round(trigger.current_value)} WPM`,
                difficulty: getCEFRDifficulty(targetLevel)
              },
              {
                type: 'articulation_drill',
                instruction: 'Practice tongue twisters to improve articulation speed',
                target: 'Maintain clarity at higher speeds',
                difficulty: getCEFRDifficulty(targetLevel)
              }
            ]
          },
          reason: 'Speaking rate below target level'
        });
        break;

      case 'rhythm_practice':
        items.push({
          id: `rhythm_practice_${index}`,
          type: 'fluency_practice',
          content: {
            title: 'Speech Rhythm Enhancement',
            message: trigger.message,
            level: targetLevel,
            exercises: [
              {
                type: 'metronome_practice',
                instruction: 'Practice speaking with a metronome to develop consistent rhythm',
                target: 'Achieve consistent timing patterns',
                difficulty: getCEFRDifficulty(targetLevel)
              },
              {
                type: 'stress_timing',
                instruction: 'Focus on stressed syllables in speech timing',
                target: 'Develop natural stress patterns',
                difficulty: getCEFRDifficulty(targetLevel)
              }
            ]
          },
          reason: 'Speech rhythm inconsistency detected'
        });
        break;

      case 'disfluency_awareness':
        items.push({
          id: `disfluency_awareness_${index}`,
          type: 'fluency_practice',
          content: {
            title: 'Disfluency Reduction',
            message: trigger.message,
            level: targetLevel,
            exercises: [
              {
                type: 'self_monitoring',
                instruction: 'Record yourself and identify hesitations and repetitions',
                target: 'Reduce disfluencies by 50%',
                difficulty: getCEFRDifficulty(targetLevel)
              },
              {
                type: 'planning_practice',
                instruction: 'Practice organizing thoughts before speaking',
                target: 'Speak with greater confidence',
                difficulty: getCEFRDifficulty(targetLevel)
              }
            ]
          },
          reason: 'Disfluency patterns affecting speech quality'
        });
        break;
    }
  });

  return items;
}

/**
 * XState machine integration helpers
 */
export const fluencyMachineEvents = {
  // Fluency analysis complete
  FLUENCY_ANALYSIS_COMPLETE: 'FLUENCY_ANALYSIS_COMPLETE',

  // Specific coaching triggers
  TRIGGER_FLUENCY_INTENSIVE: 'TRIGGER_FLUENCY_INTENSIVE',
  TRIGGER_RHYTHM_COACHING: 'TRIGGER_RHYTHM_COACHING',
  TRIGGER_CONTINUOUS_SPEECH: 'TRIGGER_CONTINUOUS_SPEECH',
  TRIGGER_FLOW_PRACTICE: 'TRIGGER_FLOW_PRACTICE',
  TRIGGER_LEVEL_SPECIFIC_FLUENCY: 'TRIGGER_LEVEL_SPECIFIC_FLUENCY',
  TRIGGER_REAL_TIME_COACHING: 'TRIGGER_REAL_TIME_COACHING',

  // Real-time events
  REAL_TIME_FLUENCY_UPDATE: 'REAL_TIME_FLUENCY_UPDATE',
  REAL_TIME_INTERVENTION: 'REAL_TIME_INTERVENTION'
};

/**
 * Create XState actions for fluency coaching
 */
export const createFluencyActions = (context: any) => ({
  processFluencyMetrics: (context: any, event: any) => {
    const fluencyMetrics: FluencyMetrics = event.fluencyMetrics;
    const enhancedMetrics = fluencyToNLPMetrics(fluencyMetrics, context.nlpMetrics);

    return {
      ...context,
      fluencyMetrics,
      nlpMetrics: enhancedMetrics,
      coachingItems: generateFluencyCoachingItems(fluencyMetrics, context.targetLevel || 'B1')
    };
  },

  triggerFluencyCoaching: (context: any, event: any) => {
    const coachingType = event.payload?.intervention_type || 'general_fluency';
    const message = event.payload?.reason || 'Fluency coaching recommended';

    return {
      ...context,
      activeCoaching: {
        type: coachingType,
        message,
        timestamp: new Date().toISOString(),
        priority: event.payload?.priority || 5
      }
    };
  },

  updateRealTimeFluency: (context: any, event: any) => {
    const realTimeState = event.realTimeState;

    return {
      ...context,
      realTimeFluency: realTimeState,
      shouldIntervene: realTimeState.should_intervene
    };
  }
});

/**
 * Get CEFR-appropriate difficulty level for exercises
 */
function getCEFRDifficulty(level: CEFRLevel): 'beginner' | 'intermediate' | 'advanced' {
  if (level === 'A1' || level === 'A2') return 'beginner';
  if (level === 'B1' || level === 'B2') return 'intermediate';
  return 'advanced';
}

/**
 * Real-time fluency coaching configuration
 */
export const realTimeCoachingConfig = {
  // Intervention thresholds for real-time coaching
  thresholds: {
    emergency_wpm: 30,        // Emergency intervention for very slow speech
    warning_wpm: 50,          // Warning threshold
    max_pause_ratio: 0.7,     // Maximum acceptable pause ratio
    intervention_delay: 3000   // Wait 3 seconds before showing intervention
  },

  // Coaching message templates
  messages: {
    very_slow: "Try to speak a bit faster - aim for steady, natural pace",
    too_many_pauses: "Reduce pauses between words - practice smooth flow",
    good_improvement: "Great improvement! Keep maintaining this pace",
    rhythm_issue: "Focus on consistent rhythm - like a gentle heartbeat"
  },

  // Visual feedback configuration
  visualFeedback: {
    colors: {
      excellent: '#28a745',
      good: '#ffc107',
      needs_work: '#fd7e14',
      poor: '#dc3545'
    },
    thresholds: {
      excellent: 0.8,
      good: 0.6,
      needs_work: 0.4
    }
  }
};

/**
 * Integration example for adaptive speaking machine
 */
export const integrateWithAdaptiveMachine = (machine: any) => {
  // Add fluency-specific states
  const fluencyStates = {
    fluencyAnalysis: {
      on: {
        FLUENCY_ANALYSIS_COMPLETE: {
          target: 'evaluatingFluencyRules',
          actions: ['processFluencyMetrics']
        }
      }
    },

    evaluatingFluencyRules: {
      always: [
        {
          target: 'fluencyIntensive',
          cond: (context: any) => context.nlpMetrics?.fluency_score < 0.3
        },
        {
          target: 'rhythmCoaching',
          cond: (context: any) => context.nlpMetrics?.rhythm_consistency < 0.4
        },
        {
          target: 'mainPractice',
          actions: ['triggerFluencyCoaching']
        }
      ]
    },

    fluencyIntensive: {
      // Intensive fluency practice mode
      on: {
        COMPLETE_INTENSIVE: 'mainPractice'
      }
    },

    rhythmCoaching: {
      // Rhythm-specific coaching mode
      on: {
        COMPLETE_RHYTHM: 'mainPractice'
      }
    }
  };

  // Add fluency events to existing machine
  return machine.withConfig({
    actions: createFluencyActions({}),
    states: {
      ...machine.config.states,
      ...fluencyStates
    }
  });
};

/**
 * Export comprehensive fluency integration
 */
export const fluencyIntegration = {
  rules: fluencyAdaptiveRules,
  events: fluencyMachineEvents,
  actions: createFluencyActions,
  coaching: generateFluencyCoachingItems,
  metrics: fluencyToNLPMetrics,
  config: realTimeCoachingConfig
};