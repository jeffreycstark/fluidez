/**
 * Enhanced Speaking Flow Machine Actions
 *
 * Implementation of XState actions for the enhanced speaking flow machine.
 * Handles integration with FluencyAnalyzer, CEFREngine, and database persistence.
 */

import type { EnhancedSpeakingContext, EnhancedSpeakingEvent } from './enhancedSpeakingFlowMachine';
import { FluencyAnalyzer, createFluencyAnalyzer, integrateWithEnhancedRecorder } from '../lib/fluencyAnalysis';
import { CEFREngine } from '../lib/cefrEngine';
import { saveAttempt, logEvent } from '../lib/supabase';

/**
 * Initialize session with fluency analyzer and learner profile
 */
export const initializeSession = ({ context, event }: { context: EnhancedSpeakingContext; event: EnhancedSpeakingEvent }) => {
  if (event.type !== 'START_SESSION') return;

  setTimeout(async () => {
    try {
      // Create attempt in database
      const attempt = await saveAttempt({
        learner_id: event.learnerId,
        started_at: new Date().toISOString(),
        meta: {
          session_type: 'enhanced_speaking_flow',
          target_level: event.targetLevel,
          analysis_enabled: context.analysisEnabled
        }
      });

      // Initialize fluency analyzer if not provided
      let fluencyAnalyzer = context.fluencyAnalyzer;
      if (!fluencyAnalyzer && context.analysisEnabled) {
        fluencyAnalyzer = createFluencyAnalyzer();
      }

      // Determine current level (would typically load from learner profile)
      const currentLevel = event.targetLevel || 'B1'; // Fallback to B1

      // Log initialization event
      if (attempt.id) {
        await logEvent({
          attempt_id: attempt.id,
          t: 0,
          type: 'session_initialized',
          payload: {
            target_level: event.targetLevel,
            analysis_enabled: context.analysisEnabled,
            coaching_sensitivity: context.coachingSensitivity
          }
        });
      }

      // Send success event to machine
      const machine = (globalThis as any).enhancedSpeakingFlowService;
      if (machine) {
        machine.send({
          type: 'INITIALIZE_COMPLETE',
          currentLevel
        });
      }

    } catch (error) {
      console.error('Session initialization failed:', error);
      const machine = (globalThis as any).enhancedSpeakingFlowService;
      if (machine) {
        machine.send({
          type: 'INITIALIZATION_FAILED',
          error: error instanceof Error ? error.message : 'Unknown initialization error'
        });
      }
    }
  }, 100); // Small delay to ensure machine is ready
};

/**
 * Display comprehensive results with progress and recommendations
 */
export const displayResults = ({ context }: { context: EnhancedSpeakingContext; event: EnhancedSpeakingEvent }) => {
  setTimeout(async () => {
    try {
      // Log final results to database
      if (context.attemptId) {
        await logEvent({
          attempt_id: context.attemptId,
          t: Math.floor((Date.now() - new Date(context.sessionAnalytics.totalRecordingTime).getTime()) / 1000),
          type: 'session_completed',
          payload: {
            total_phases: Object.keys(context.phaseProgress).length,
            completed_phases: Object.values(context.phaseProgress).filter(p => p === 'completed').length,
            total_interventions: context.coachingHistory.length,
            final_assessment: context.finalAssessment,
            session_analytics: context.sessionAnalytics
          }
        });

        // Update attempt with completion time
        // Note: Would need to implement updateAttempt function
        console.log('Session completed successfully:', {
          attemptId: context.attemptId,
          finalLevel: context.finalAssessment?.level,
          interventionCount: context.coachingHistory.length,
          achievements: context.sessionAnalytics.achievements
        });
      }

      // Generate progress report
      const progressReport = generateProgressReport(context);
      console.log('Progress Report:', progressReport);

    } catch (error) {
      console.error('Error displaying results:', error);
    }
  }, 100);
};

/**
 * Cleanup session resources
 */
export const cleanupSession = ({ context }: { context: EnhancedSpeakingContext; event: EnhancedSpeakingEvent }) => {
  // Stop fluency analyzer if running
  if (context.fluencyAnalyzer) {
    context.fluencyAnalyzer.stopRealTimeAnalysis();
  }

  // Clear global references
  delete (globalThis as any).enhancedSpeakingFlowService;

  console.log('Session cleanup completed:', {
    attemptId: context.attemptId,
    totalRecordingTime: context.sessionAnalytics.totalRecordingTime,
    interventionCount: context.sessionAnalytics.interventionCount
  });
};

/**
 * Generate comprehensive progress report
 */
function generateProgressReport(context: EnhancedSpeakingContext) {
  const report = {
    session: {
      id: context.attemptId,
      learner_id: context.learnerId,
      duration_minutes: Math.round(context.sessionAnalytics.totalRecordingTime / 60),
      phases_completed: Object.values(context.phaseProgress).filter(p => p === 'completed').length,
      total_phases: Object.keys(context.phaseProgress).length
    },
    assessment: {
      current_level: context.currentLevel,
      assessed_level: context.finalAssessment?.level,
      confidence: context.finalAssessment?.confidence,
      level_changed: context.currentLevel !== context.finalAssessment?.level
    },
    coaching: {
      total_interventions: context.coachingHistory.length,
      completed_interventions: context.coachingHistory.filter(i => i.userResponse === 'completed').length,
      most_common_issue: context.sessionAnalytics.mostCommonIssue,
      coaching_effectiveness: calculateCoachingEffectiveness(context)
    },
    progress: {
      improvement_areas: context.sessionAnalytics.improvementAreas,
      achievements: context.sessionAnalytics.achievements,
      next_session_recommendations: context.sessionAnalytics.nextSessionRecommendations
    },
    technical: {
      analysis_enabled: context.analysisEnabled,
      fallback_mode: context.fallbackMode,
      error_count: context.errors.length,
      retry_count: context.retryCount
    }
  };

  return report;
}

/**
 * Calculate coaching effectiveness based on user responses and improvements
 */
function calculateCoachingEffectiveness(context: EnhancedSpeakingContext): number {
  if (context.coachingHistory.length === 0) return 1.0; // No interventions needed = perfect

  const completedInterventions = context.coachingHistory.filter(i => i.userResponse === 'completed').length;
  const skippedInterventions = context.coachingHistory.filter(i => i.userResponse === 'skipped').length;
  const dismissedInterventions = context.coachingHistory.filter(i => i.userResponse === 'dismissed').length;

  // Weight: completed = 1.0, skipped = 0.3, dismissed = 0.0
  const totalWeight = context.coachingHistory.length;
  const effectiveWeight = (completedInterventions * 1.0) + (skippedInterventions * 0.3);

  return effectiveWeight / totalWeight;
}

/**
 * Integration helper for real-time fluency analysis
 */
export function setupRealTimeFluencyIntegration(
  fluencyAnalyzer: FluencyAnalyzer,
  audioContext: AudioContext,
  analyser: AnalyserNode,
  machineService: any
) {
  integrateWithEnhancedRecorder(fluencyAnalyzer, audioContext, analyser, {
    onRealTimeUpdate: (state) => {
      machineService.send({
        type: 'REALTIME_STATE_UPDATE',
        state
      });
    },

    onInterventionTrigger: (message, type) => {
      // Convert intervention message to proper trigger format
      const triggerType = mapInterventionTypeToTriggerType(type);
      const trigger = {
        type: triggerType,
        priority: 8, // High priority for real-time triggers
        message,
        suggested_exercises: [],
        trigger_threshold: 0.5,
        current_value: 0.7 // Would be calculated from actual metrics
      };

      machineService.send({
        type: 'INTERVENTION_TRIGGERED',
        trigger,
        phase: machineService.state.context.currentPhase
      });
    },

    onFluencyComplete: (metrics) => {
      machineService.send({
        type: 'FLUENCY_ANALYSIS_COMPLETE',
        metrics,
        phase: machineService.state.context.currentPhase
      });
    }
  });
}

/**
 * Map intervention type string to proper trigger type
 */
function mapInterventionTypeToTriggerType(type: string): 'pause_reduction' | 'speed_training' | 'rhythm_practice' | 'disfluency_awareness' {
  const mapping: Record<string, any> = {
    'real_time': 'pause_reduction', // Default for real-time interventions
    'pause': 'pause_reduction',
    'speed': 'speed_training',
    'rhythm': 'rhythm_practice',
    'disfluency': 'disfluency_awareness'
  };

  return mapping[type] || 'pause_reduction';
}

/**
 * Enhanced recorder integration factory
 */
export function createEnhancedRecorderWithFluencyAnalysis() {
  return {
    async initialize(options: {
      attemptId: string;
      duration: number;
      onComplete: (data: any) => void;
      onError: (error: Error) => void;
      machineService?: any;
    }) {
      try {
        // Create fluency analyzer
        const fluencyAnalyzer = createFluencyAnalyzer();

        // Setup audio context (would integrate with existing EnhancedRecorder)
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048;

        // Setup real-time integration if machine service provided
        if (options.machineService) {
          setupRealTimeFluencyIntegration(fluencyAnalyzer, audioContext, analyser, options.machineService);
        }

        return {
          fluencyAnalyzer,
          audioContext,
          analyser,
          start: async () => {
            await fluencyAnalyzer.initializeRealTimeAnalysis(audioContext, analyser);
          },
          stop: () => {
            fluencyAnalyzer.stopRealTimeAnalysis();
          }
        };

      } catch (error) {
        options.onError(error as Error);
        throw error;
      }
    }
  };
}

/**
 * CEFR assessment integration helper
 */
export function assessRecordingWithCEFR(
  recordingData: any,
  fluencyMetrics?: any
): Promise<any> {
  return new Promise((resolve) => {
    setTimeout(() => {
      try {
        // Convert fluency metrics to CEFR-compatible format
        const cefrMetrics = fluencyMetrics ? {
          fluency: fluencyMetrics.overall_fluency_score,
          accuracy: Math.max(0.3, 1 - fluencyMetrics.disfluency_ratio),
          complexity: Math.min(0.8, fluencyMetrics.words_per_minute / 200),
          coherence: fluencyMetrics.flow_score,
          ttr: 0.45, // Would need actual transcript analysis
          wpm: fluencyMetrics.words_per_minute,
          pause_ratio: fluencyMetrics.pause_ratio
        } : {
          fluency: recordingData.pauseRatio ? (1 - recordingData.pauseRatio) : 0.5
        };

        const skillScore = CEFREngine.assessSpeakingSkill(cefrMetrics);
        resolve(skillScore);

      } catch (error) {
        console.error('CEFR assessment error:', error);
        // Return fallback assessment
        resolve({
          score: 0.5,
          confidence: 0.3,
          evidence_count: 1,
          raw_metrics: recordingData
        });
      }
    }, 1000); // Simulate processing time
  });
}

// Export all actions for the machine
export const enhancedSpeakingFlowActions = {
  initializeSession,
  displayResults,
  cleanupSession
};