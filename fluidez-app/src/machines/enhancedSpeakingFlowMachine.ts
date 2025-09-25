/**
 * Enhanced Speaking Flow XState Machine
 *
 * Sophisticated state machine for real-time speaking assessment with intelligent coaching interventions.
 * Integrates with FluencyAnalyzer for real-time analysis, CEFREngine for level assessment,
 * and provides seamless coaching experience with progress tracking.
 *
 * Features:
 * - Multi-phase flow: Warmup → Practice → Real-time Coaching → Assessment → Results
 * - Real-time fluency analysis with intervention triggers
 * - CEFR-aligned coaching and assessment
 * - Session-to-session progress tracking
 * - Robust error handling and graceful degradation
 */

import { createMachine, assign, createActor, ActorRefFrom } from 'xstate';
import { FluencyAnalyzer, FluencyMetrics, RealTimeFluencyState, InterventionTrigger } from '../lib/fluencyAnalysis';
import { CEFREngine, CEFRLevel, CEFRAssessment, CEFRSkillScore } from '../lib/cefrEngine';
import { NLPMetrics } from '../lib/realtimeSubscription';

// ===== TYPE DEFINITIONS =====

export type SpeakingPhase = 'warmup' | 'practice1' | 'practice2' | 'practice3' | 'assessment';
export type CoachingType = 'pause_reduction' | 'speed_training' | 'rhythm_practice' | 'disfluency_awareness' | 'general';

export interface RecordingData {
  phase: SpeakingPhase;
  duration: number;
  storageKey: string;
  pauseRatio?: number;
  transcript?: string;
  fluencyMetrics?: FluencyMetrics;
  cefrScore?: CEFRSkillScore;
  timestamp: string;
}

export interface CoachingIntervention {
  id: string;
  type: CoachingType;
  trigger: InterventionTrigger;
  phase: SpeakingPhase;
  timestamp: string;
  userResponse: 'completed' | 'skipped' | 'dismissed';
  effectivenessScore?: number; // Calculated post-intervention
}

export interface ProgressMetrics {
  sessionNumber: number;
  previousSessionScore?: number;
  currentSessionScore: number;
  improvementRate: number;
  consistencyScore: number;
  streakDays: number;
  totalPracticeMinutes: number;
}

export interface SessionAnalytics {
  totalRecordingTime: number;
  interventionCount: number;
  mostCommonIssue: CoachingType | null;
  improvementAreas: string[];
  achievements: string[];
  nextSessionRecommendations: string[];
}

export interface EnhancedSpeakingContext {
  // Core session data
  attemptId?: string;
  learnerId?: string;
  targetLevel?: CEFRLevel;
  currentLevel?: CEFRLevel;

  // Recording and analysis
  recordings: RecordingData[];
  currentPhase: SpeakingPhase;
  phaseProgress: Record<SpeakingPhase, 'pending' | 'recording' | 'completed'>;

  // Real-time fluency analysis
  fluencyAnalyzer?: FluencyAnalyzer;
  realtimeState?: RealTimeFluencyState;
  analysisEnabled: boolean;

  // Coaching system
  coachingHistory: CoachingIntervention[];
  pendingIntervention?: CoachingIntervention;
  interventionCooldown: number; // ms since last intervention
  coachingSensitivity: 'low' | 'medium' | 'high';

  // CEFR assessment
  skillAssessments: Partial<Record<SpeakingPhase, CEFRSkillScore>>;
  finalAssessment?: CEFRAssessment;

  // Progress and analytics
  progressMetrics?: ProgressMetrics;
  sessionAnalytics: SessionAnalytics;

  // Error handling
  errors: string[];
  fallbackMode: boolean;
  retryCount: number;
}

export type EnhancedSpeakingEvent =
  // Session lifecycle
  | { type: 'START_SESSION'; attemptId: string; learnerId: string; targetLevel?: CEFRLevel }
  | { type: 'INITIALIZE_COMPLETE'; currentLevel: CEFRLevel }
  | { type: 'INITIALIZATION_FAILED'; error: string }

  // Recording events
  | { type: 'BEGIN_RECORDING'; phase: SpeakingPhase }
  | { type: 'RECORDING_COMPLETE'; data: Omit<RecordingData, 'fluencyMetrics' | 'cefrScore'> }
  | { type: 'RECORDING_FAILED'; error: string; phase: SpeakingPhase }

  // Analysis events
  | { type: 'FLUENCY_ANALYSIS_COMPLETE'; metrics: FluencyMetrics; phase: SpeakingPhase }
  | { type: 'REALTIME_STATE_UPDATE'; state: RealTimeFluencyState }
  | { type: 'NLP_METRICS_RECEIVED'; metrics: NLPMetrics; phase: SpeakingPhase }

  // Coaching events
  | { type: 'INTERVENTION_TRIGGERED'; trigger: InterventionTrigger; phase: SpeakingPhase }
  | { type: 'COACHING_COMPLETED'; interventionId: string }
  | { type: 'COACHING_SKIPPED'; interventionId: string }
  | { type: 'COACHING_DISMISSED'; interventionId: string }
  | { type: 'RESUME_RECORDING' }

  // Assessment events
  | { type: 'CEFR_ASSESSMENT_COMPLETE'; assessment: CEFRAssessment }
  | { type: 'PROGRESS_CALCULATED'; metrics: ProgressMetrics }

  // User actions
  | { type: 'CONTINUE' }
  | { type: 'RETRY_PHASE'; phase: SpeakingPhase }
  | { type: 'SKIP_PHASE'; phase: SpeakingPhase }
  | { type: 'END_SESSION' }

  // Error handling
  | { type: 'HANDLE_ERROR'; error: string }
  | { type: 'ENABLE_FALLBACK_MODE' }
  | { type: 'RESET_ERROR_STATE' };

// ===== UTILITY FUNCTIONS =====

const createInitialContext = (): EnhancedSpeakingContext => ({
  recordings: [],
  currentPhase: 'warmup',
  phaseProgress: {
    warmup: 'pending',
    practice1: 'pending',
    practice2: 'pending',
    practice3: 'pending',
    assessment: 'pending'
  },
  analysisEnabled: true,
  coachingHistory: [],
  interventionCooldown: 0,
  coachingSensitivity: 'medium',
  skillAssessments: {},
  sessionAnalytics: {
    totalRecordingTime: 0,
    interventionCount: 0,
    mostCommonIssue: null,
    improvementAreas: [],
    achievements: [],
    nextSessionRecommendations: []
  },
  errors: [],
  fallbackMode: false,
  retryCount: 0
});

const calculatePhaseDuration = (phase: SpeakingPhase): number => {
  const durations: Record<SpeakingPhase, number> = {
    warmup: 20,
    practice1: 60,
    practice2: 60,
    practice3: 90,
    assessment: 120
  };
  return durations[phase];
};

const getCoachingSensitivityThreshold = (sensitivity: 'low' | 'medium' | 'high'): number => {
  const thresholds = { low: 0.8, medium: 0.6, high: 0.4 };
  return thresholds[sensitivity];
};

const getNextPhase = (currentPhase: SpeakingPhase): SpeakingPhase | null => {
  const phases: SpeakingPhase[] = ['warmup', 'practice1', 'practice2', 'practice3', 'assessment'];
  const currentIndex = phases.indexOf(currentPhase);
  return currentIndex < phases.length - 1 ? phases[currentIndex + 1] : null;
};

// ===== GUARDS =====

const shouldTriggerIntervention = (context: EnhancedSpeakingContext, event: any): boolean => {
  if (!context.analysisEnabled || context.fallbackMode) return false;
  if (context.currentPhase === 'warmup') return false; // No interruptions during warmup
  if (context.currentPhase === 'assessment') return false; // No interruptions during assessment

  const now = Date.now();
  const minCooldown = 30000; // 30 seconds minimum between interventions
  if (now - context.interventionCooldown < minCooldown) return false;

  const threshold = getCoachingSensitivityThreshold(context.coachingSensitivity);
  const triggerPriority = event.trigger?.priority || 0;

  return triggerPriority >= threshold * 10; // Convert to 1-10 scale
};

const canProceedToNextPhase = (context: EnhancedSpeakingContext): boolean => {
  return context.phaseProgress[context.currentPhase] === 'completed';
};

const hasMorePhases = (context: EnhancedSpeakingContext): boolean => {
  return getNextPhase(context.currentPhase) !== null;
};

const shouldEnableFallbackMode = (context: EnhancedSpeakingContext): boolean => {
  return context.errors.length > 2 || context.retryCount > 3;
};

// ===== ACTIONS =====

const assignSessionData = assign({
  attemptId: (_, event) => event.type === 'START_SESSION' ? event.attemptId : undefined,
  learnerId: (_, event) => event.type === 'START_SESSION' ? event.learnerId : undefined,
  targetLevel: (_, event) => event.type === 'START_SESSION' ? event.targetLevel : undefined
});

const updateCurrentLevel = assign({
  currentLevel: (_, event) => event.type === 'INITIALIZE_COMPLETE' ? event.currentLevel : undefined
});

const startPhaseRecording = assign({
  currentPhase: (_, event) => event.type === 'BEGIN_RECORDING' ? event.phase : 'warmup',
  phaseProgress: (context, event) => ({
    ...context.phaseProgress,
    [event.type === 'BEGIN_RECORDING' ? event.phase : 'warmup']: 'recording' as const
  })
});

const completeRecording = assign({
  recordings: (context, event) => {
    if (event.type !== 'RECORDING_COMPLETE') return context.recordings;
    return [...context.recordings, {
      ...event.data,
      timestamp: new Date().toISOString()
    }];
  },
  phaseProgress: (context, event) => {
    if (event.type !== 'RECORDING_COMPLETE') return context.phaseProgress;
    return {
      ...context.phaseProgress,
      [event.data.phase]: 'completed' as const
    };
  },
  sessionAnalytics: (context, event) => {
    if (event.type !== 'RECORDING_COMPLETE') return context.sessionAnalytics;
    return {
      ...context.sessionAnalytics,
      totalRecordingTime: context.sessionAnalytics.totalRecordingTime + event.data.duration
    };
  }
});

const updateFluencyMetrics = assign({
  recordings: (context, event) => {
    if (event.type !== 'FLUENCY_ANALYSIS_COMPLETE') return context.recordings;
    return context.recordings.map(recording =>
      recording.phase === event.phase
        ? { ...recording, fluencyMetrics: event.metrics }
        : recording
    );
  },
  skillAssessments: (context, event) => {
    if (event.type !== 'FLUENCY_ANALYSIS_COMPLETE') return context.skillAssessments;

    // Convert fluency metrics to CEFR skill score
    const cefrCompatibleMetrics = context.fluencyAnalyzer?.getCEFRFluencyAssessment(event.metrics);
    const skillScore = CEFREngine.assessSpeakingSkill(cefrCompatibleMetrics || {});

    return {
      ...context.skillAssessments,
      [event.phase]: skillScore
    };
  }
});

const updateRealtimeState = assign({
  realtimeState: (_, event) => event.type === 'REALTIME_STATE_UPDATE' ? event.state : undefined
});

const triggerCoachingIntervention = assign({
  pendingIntervention: (context, event) => {
    if (event.type !== 'INTERVENTION_TRIGGERED') return context.pendingIntervention;

    return {
      id: `intervention_${Date.now()}`,
      type: event.trigger.type,
      trigger: event.trigger,
      phase: event.phase,
      timestamp: new Date().toISOString(),
      userResponse: 'completed' // Will be updated based on user action
    };
  },
  interventionCooldown: () => Date.now()
});

const completeCoachingIntervention = assign({
  coachingHistory: (context, event) => {
    if (!context.pendingIntervention) return context.coachingHistory;

    const response = event.type === 'COACHING_COMPLETED' ? 'completed' :
                    event.type === 'COACHING_SKIPPED' ? 'skipped' : 'dismissed';

    return [...context.coachingHistory, {
      ...context.pendingIntervention,
      userResponse: response as any
    }];
  },
  pendingIntervention: () => undefined,
  sessionAnalytics: (context) => ({
    ...context.sessionAnalytics,
    interventionCount: context.sessionAnalytics.interventionCount + 1
  })
});

const advanceToNextPhase = assign({
  currentPhase: (context) => getNextPhase(context.currentPhase) || context.currentPhase
});

const calculateFinalAssessment = assign({
  finalAssessment: (context) => {
    if (!context.learnerId) return undefined;

    // Create skill scores from phase assessments
    const speakingScore: CEFRSkillScore = {
      score: Object.values(context.skillAssessments).reduce((sum, assessment) =>
        sum + (assessment?.score || 0), 0) / Object.keys(context.skillAssessments).length || 0.5,
      confidence: Object.values(context.skillAssessments).reduce((sum, assessment) =>
        sum + (assessment?.confidence || 0), 0) / Object.keys(context.skillAssessments).length || 0.5,
      evidence_count: Object.keys(context.skillAssessments).length,
      raw_metrics: {}
    };

    const skillScores = {
      speaking: speakingScore,
      listening: { score: 0.5, confidence: 0.1, evidence_count: 0 }, // Would be assessed separately
      reading: { score: 0.5, confidence: 0.1, evidence_count: 0 },   // Would be assessed separately
      writing: { score: 0.5, confidence: 0.1, evidence_count: 0 }    // Would be assessed separately
    };

    const { level, confidence } = CEFREngine.calculateOverallLevel(skillScores);

    const assessment: CEFRAssessment = {
      learner_id: context.learnerId,
      level,
      confidence,
      skill_scores: skillScores,
      evidence: context.recordings.map(recording => ({
        type: `speaking_${recording.phase}`,
        task_id: recording.storageKey,
        score: context.skillAssessments[recording.phase]?.score || 0.5,
        metrics: context.skillAssessments[recording.phase]?.raw_metrics || {},
        timestamp: recording.timestamp,
        weight: recording.phase === 'assessment' ? 2.0 : 1.0
      })),
      assessment_type: 'progress',
      assessed_at: new Date().toISOString()
    };

    return assessment;
  }
});

const updateSessionAnalytics = assign({
  sessionAnalytics: (context) => {
    const interventionTypes = context.coachingHistory.map(i => i.type);
    const typeCounts = interventionTypes.reduce((acc, type) => {
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<CoachingType, number>);

    const mostCommonIssue = Object.entries(typeCounts)
      .sort(([,a], [,b]) => b - a)[0]?.[0] as CoachingType || null;

    const improvements: string[] = [];
    const achievements: string[] = [];

    // Analyze improvement patterns
    if (context.recordings.length >= 2) {
      const firstRecording = context.recordings[0];
      const lastRecording = context.recordings[context.recordings.length - 1];

      if (firstRecording.pauseRatio && lastRecording.pauseRatio) {
        if (lastRecording.pauseRatio < firstRecording.pauseRatio * 0.8) {
          improvements.push('Reduced pauses significantly');
          achievements.push('Fluency Improvement');
        }
      }

      if (firstRecording.fluencyMetrics && lastRecording.fluencyMetrics) {
        if (lastRecording.fluencyMetrics.words_per_minute > firstRecording.fluencyMetrics.words_per_minute * 1.1) {
          improvements.push('Increased speaking speed');
          achievements.push('Speed Boost');
        }
      }
    }

    // Generate next session recommendations
    const recommendations: string[] = [];
    if (mostCommonIssue === 'pause_reduction') {
      recommendations.push('Practice continuous speaking exercises');
    }
    if (mostCommonIssue === 'speed_training') {
      recommendations.push('Focus on articulation and pronunciation');
    }
    if (context.coachingHistory.length === 0) {
      recommendations.push('Try more challenging speaking topics');
      achievements.push('Smooth Operator');
    }

    return {
      ...context.sessionAnalytics,
      mostCommonIssue,
      improvementAreas: improvements,
      achievements,
      nextSessionRecommendations: recommendations
    };
  }
});

const handleError = assign({
  errors: (context, event) => event.type === 'HANDLE_ERROR' ?
    [...context.errors, event.error] : context.errors,
  retryCount: (context) => context.retryCount + 1
});

const enableFallbackMode = assign({
  fallbackMode: () => true,
  analysisEnabled: () => false,
  coachingSensitivity: () => 'low' as const
});

// Import actions
import { enhancedSpeakingFlowActions } from './enhancedSpeakingFlowActions';

// ===== STATE MACHINE =====

export const enhancedSpeakingFlowMachine = createMachine({
  id: 'enhancedSpeakingFlow',
  initial: 'idle',
  context: createInitialContext(),

  states: {
    idle: {
      on: {
        START_SESSION: {
          target: 'initializing',
          actions: assignSessionData
        }
      }
    },

    initializing: {
      // Initialize fluency analyzer, load learner profile, determine current level
      entry: enhancedSpeakingFlowActions.initializeSession,
      on: {
        INITIALIZE_COMPLETE: {
          target: 'introduction',
          actions: updateCurrentLevel
        },
        INITIALIZATION_FAILED: {
          target: 'fallback',
          actions: [handleError, enableFallbackMode]
        }
      },
      after: {
        10000: {
          target: 'fallback',
          actions: [
            assign({ errors: ({ context }) => [...context.errors, 'Initialization timeout'] }),
            enableFallbackMode
          ]
        }
      }
    },

    introduction: {
      // Explain the enhanced flow with real-time coaching
      on: {
        CONTINUE: 'warmup'
      }
    },

    warmup: {
      // 20-second baseline recording, no coaching interruptions
      initial: 'preparing',
      states: {
        preparing: {
          on: {
            BEGIN_RECORDING: {
              target: 'recording',
              actions: startPhaseRecording
            }
          }
        },

        recording: {
          // Real-time monitoring but no interventions during warmup
          on: {
            REALTIME_STATE_UPDATE: {
              actions: updateRealtimeState
            },
            RECORDING_COMPLETE: {
              target: 'analyzing',
              actions: completeRecording
            },
            RECORDING_FAILED: {
              target: '#enhancedSpeakingFlow.error',
              actions: handleError
            }
          }
        },

        analyzing: {
          on: {
            FLUENCY_ANALYSIS_COMPLETE: {
              target: '#enhancedSpeakingFlow.practice',
              actions: [updateFluencyMetrics, advanceToNextPhase]
            },
            HANDLE_ERROR: {
              target: '#enhancedSpeakingFlow.practice',
              actions: [handleError, advanceToNextPhase]
            }
          },
          after: {
            15000: {
              target: '#enhancedSpeakingFlow.practice',
              actions: advanceToNextPhase
            }
          }
        }
      }
    },

    practice: {
      // Multi-phase practice with real-time coaching
      initial: 'checkPhase',
      states: {
        checkPhase: {
          always: [
            {
              target: 'preparing',
              guard: ({ context }) => context.currentPhase !== 'assessment'
            },
            {
              target: '#enhancedSpeakingFlow.assessment'
            }
          ]
        },

        preparing: {
          on: {
            BEGIN_RECORDING: {
              target: 'activeRecording',
              actions: startPhaseRecording
            }
          }
        },

        activeRecording: {
          // Parallel state: recording + coaching monitoring
          type: 'parallel',
          states: {
            recording: {
              on: {
                RECORDING_COMPLETE: {
                  target: '#enhancedSpeakingFlow.practice.analyzing',
                  actions: completeRecording
                },
                RECORDING_FAILED: {
                  target: '#enhancedSpeakingFlow.error',
                  actions: handleError
                }
              }
            },

            monitoring: {
              on: {
                REALTIME_STATE_UPDATE: {
                  actions: updateRealtimeState
                },
                INTERVENTION_TRIGGERED: [
                  {
                    target: '#enhancedSpeakingFlow.practice.coaching',
                    guard: shouldTriggerIntervention,
                    actions: triggerCoachingIntervention
                  }
                ]
              }
            }
          }
        },

        coaching: {
          // Pause recording, show intervention, resume
          on: {
            COACHING_COMPLETED: {
              target: 'activeRecording',
              actions: completeCoachingIntervention
            },
            COACHING_SKIPPED: {
              target: 'activeRecording',
              actions: completeCoachingIntervention
            },
            COACHING_DISMISSED: {
              target: 'activeRecording',
              actions: completeCoachingIntervention
            }
          }
        },

        analyzing: {
          on: {
            FLUENCY_ANALYSIS_COMPLETE: {
              target: 'phaseComplete',
              actions: updateFluencyMetrics
            },
            HANDLE_ERROR: {
              target: 'phaseComplete',
              actions: handleError
            }
          },
          after: {
            15000: 'phaseComplete'
          }
        },

        phaseComplete: {
          always: [
            {
              target: 'checkPhase',
              guard: hasMorePhases,
              actions: advanceToNextPhase
            },
            {
              target: '#enhancedSpeakingFlow.assessment'
            }
          ]
        }
      }
    },

    assessment: {
      // Final recording for CEFR assessment, no interruptions
      initial: 'preparing',
      states: {
        preparing: {
          on: {
            BEGIN_RECORDING: {
              target: 'recording',
              actions: startPhaseRecording
            }
          }
        },

        recording: {
          on: {
            REALTIME_STATE_UPDATE: {
              actions: updateRealtimeState
            },
            RECORDING_COMPLETE: {
              target: 'analyzing',
              actions: completeRecording
            },
            RECORDING_FAILED: {
              target: '#enhancedSpeakingFlow.error',
              actions: handleError
            }
          }
        },

        analyzing: {
          on: {
            FLUENCY_ANALYSIS_COMPLETE: {
              target: '#enhancedSpeakingFlow.results',
              actions: [updateFluencyMetrics, calculateFinalAssessment, updateSessionAnalytics]
            },
            HANDLE_ERROR: {
              target: '#enhancedSpeakingFlow.results',
              actions: [handleError, calculateFinalAssessment, updateSessionAnalytics]
            }
          },
          after: {
            20000: {
              target: '#enhancedSpeakingFlow.results',
              actions: [calculateFinalAssessment, updateSessionAnalytics]
            }
          }
        }
      }
    },

    results: {
      // Show comprehensive results, progress, and recommendations
      entry: enhancedSpeakingFlowActions.displayResults,
      on: {
        END_SESSION: 'complete'
      }
    },

    error: {
      on: {
        RETRY_PHASE: {
          target: 'practice',
          guard: ({ context }) => context.retryCount < 3,
          actions: assign({ retryCount: ({ context }) => context.retryCount + 1 })
        },
        ENABLE_FALLBACK_MODE: {
          target: 'fallback',
          actions: enableFallbackMode
        },
        END_SESSION: 'complete'
      }
    },

    fallback: {
      // Basic recording flow without advanced features
      on: {
        BEGIN_RECORDING: 'basicRecording',
        END_SESSION: 'complete'
      }
    },

    basicRecording: {
      on: {
        RECORDING_COMPLETE: {
          target: 'results',
          actions: [completeRecording, calculateFinalAssessment, updateSessionAnalytics]
        },
        RECORDING_FAILED: {
          target: 'error',
          actions: handleError
        }
      }
    },

    complete: {
      type: 'final',
      entry: enhancedSpeakingFlowActions.cleanupSession
    }
  },

  // Global event handlers
  on: {
    HANDLE_ERROR: {
      target: '.error',
      guard: shouldEnableFallbackMode
    },
    END_SESSION: 'complete'
  }
});

// ===== MACHINE INTERPRETER UTILITIES =====

export type EnhancedSpeakingFlowService = ActorRefFrom<typeof enhancedSpeakingFlowMachine>;

/**
 * Factory function to create and start the enhanced speaking flow machine
 */
export function createEnhancedSpeakingFlowService(
  options?: {
    fluencyAnalyzer?: FluencyAnalyzer;
    coachingSensitivity?: 'low' | 'medium' | 'high';
    enableAnalysis?: boolean;
  }
): EnhancedSpeakingFlowService {
  const actor = createActor(enhancedSpeakingFlowMachine, {
    input: {
      ...createInitialContext(),
      fluencyAnalyzer: options?.fluencyAnalyzer,
      coachingSensitivity: options?.coachingSensitivity || 'medium',
      analysisEnabled: options?.enableAnalysis !== false
    }
  });

  return actor;
}

/**
 * Integration helpers for existing components
 */
export const machineUtils = {
  /**
   * Check if machine is in a recording state
   */
  isRecording: (state: any): boolean => {
    return state.matches('warmup.recording') ||
           state.matches('practice.activeRecording') ||
           state.matches('assessment.recording') ||
           state.matches('basicRecording');
  },

  /**
   * Check if coaching intervention is active
   */
  isCoaching: (state: any): boolean => {
    return state.matches('practice.coaching');
  },

  /**
   * Get current recording phase
   */
  getCurrentPhase: (context: EnhancedSpeakingContext): SpeakingPhase => {
    return context.currentPhase;
  },

  /**
   * Get phase progress for UI
   */
  getPhaseProgress: (context: EnhancedSpeakingContext) => {
    const phases: SpeakingPhase[] = ['warmup', 'practice1', 'practice2', 'practice3', 'assessment'];
    return phases.map(phase => ({
      phase,
      status: context.phaseProgress[phase],
      completed: context.phaseProgress[phase] === 'completed'
    }));
  },

  /**
   * Get coaching statistics
   */
  getCoachingStats: (context: EnhancedSpeakingContext) => ({
    totalInterventions: context.coachingHistory.length,
    completedInterventions: context.coachingHistory.filter(i => i.userResponse === 'completed').length,
    skippedInterventions: context.coachingHistory.filter(i => i.userResponse === 'skipped').length,
    mostCommonIssue: context.sessionAnalytics.mostCommonIssue
  })
};

export default enhancedSpeakingFlowMachine;