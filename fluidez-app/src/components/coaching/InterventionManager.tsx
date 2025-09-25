/**
 * InterventionManager Component
 *
 * Orchestrates real-time coaching interventions with smart timing, anti-spam logic,
 * and seamless integration with the recording flow.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CEFRLevel } from '../../lib/cefrEngine';
import { RealTimeFluencyState, InterventionTrigger } from '../../lib/fluencyAnalysis';
import { CoachingType } from '../../machines/enhancedSpeakingFlowMachine';
import { CoachingContentManager } from './CoachingContent';
import { CoachingOverlay } from './CoachingOverlay';
import { FluencyMetricsDisplay } from './FluencyMetricsDisplay';

export interface InterventionManagerProps {
  level: CEFRLevel;
  isRecording: boolean;
  realtimeState?: RealTimeFluencyState;
  interventionTriggers?: InterventionTrigger[];
  coachingSensitivity: 'low' | 'medium' | 'high';
  sessionProgress: number; // 0.0 to 1.0
  onInterventionStart: (intervention: CoachingIntervention) => void;
  onInterventionComplete: (interventionId: string, outcome: InterventionOutcome) => void;
  onRecordingPause?: () => void;
  onRecordingResume?: () => void;
  disabled?: boolean;
}

export interface CoachingIntervention {
  id: string;
  type: CoachingType;
  priority: 'low' | 'medium' | 'high' | 'critical';
  trigger: InterventionTrigger;
  startTime: number;
  sessionProgress: number;
}

export interface InterventionOutcome {
  interventionId: string;
  action: 'completed' | 'skipped' | 'dismissed';
  duration: number;
  engagementLevel: 'high' | 'medium' | 'low';
  effectivenessScore: number; // 0-1, based on post-intervention metrics
}

interface InterventionState {
  currentIntervention?: CoachingIntervention;
  recentInterventions: CoachingIntervention[];
  isShowingOverlay: boolean;
  isPaused: boolean;
  cooldownUntil: number;
  sessionStats: {
    totalInterventions: number;
    completedInterventions: number;
    skippedInterventions: number;
    dismissedInterventions: number;
    totalEngagementTime: number;
  };
}

export const InterventionManager: React.FC<InterventionManagerProps> = ({
  level,
  isRecording,
  realtimeState,
  interventionTriggers = [],
  coachingSensitivity,
  sessionProgress,
  onInterventionStart,
  onInterventionComplete,
  onRecordingPause,
  onRecordingResume,
  disabled = false
}) => {
  const [interventionState, setInterventionState] = useState<InterventionState>({
    recentInterventions: [],
    isShowingOverlay: false,
    isPaused: false,
    cooldownUntil: 0,
    sessionStats: {
      totalInterventions: 0,
      completedInterventions: 0,
      skippedInterventions: 0,
      dismissedInterventions: 0,
      totalEngagementTime: 0
    }
  });

  const interventionStartTime = useRef<number>(0);
  const lastMetricsSnapshot = useRef<RealTimeFluencyState | null>(null);
  const triggerEvaluationTimer = useRef<NodeJS.Timeout>();

  // Evaluate triggers periodically
  useEffect(() => {
    if (disabled || !isRecording || interventionState.isShowingOverlay) {
      if (triggerEvaluationTimer.current) {
        clearInterval(triggerEvaluationTimer.current);
      }
      return;
    }

    triggerEvaluationTimer.current = setInterval(() => {
      evaluateInterventionTriggers();
    }, 5000); // Evaluate every 5 seconds

    return () => {
      if (triggerEvaluationTimer.current) {
        clearInterval(triggerEvaluationTimer.current);
      }
    };
  }, [isRecording, disabled, interventionState.isShowingOverlay, coachingSensitivity]);

  // Monitor real-time state for immediate interventions
  useEffect(() => {
    if (!realtimeState || disabled || interventionState.isShowingOverlay) return;

    // Check for critical interventions that need immediate attention
    if (realtimeState.should_intervene && realtimeState.intervention_reason) {
      const criticalTrigger: InterventionTrigger = {
        type: determineTriggerType(realtimeState.intervention_reason),
        priority: 10, // Critical priority
        message: realtimeState.intervention_reason,
        suggested_exercises: getQuickTips(realtimeState.intervention_reason),
        trigger_threshold: 1.0,
        current_value: 1.0
      };

      if (shouldTriggerIntervention(criticalTrigger, 'critical')) {
        triggerIntervention(criticalTrigger, 'critical');
      }
    }

    lastMetricsSnapshot.current = realtimeState;
  }, [realtimeState, disabled, interventionState.isShowingOverlay]);

  const evaluateInterventionTriggers = useCallback(() => {
    if (!interventionTriggers.length || interventionState.isShowingOverlay) return;

    // Sort triggers by priority (highest first)
    const sortedTriggers = [...interventionTriggers].sort((a, b) => b.priority - a.priority);

    for (const trigger of sortedTriggers) {
      const priority = getPriorityFromTrigger(trigger);

      if (shouldTriggerIntervention(trigger, priority)) {
        triggerIntervention(trigger, priority);
        break; // Only trigger one intervention at a time
      }
    }
  }, [interventionTriggers, interventionState.isShowingOverlay, coachingSensitivity]);

  const shouldTriggerIntervention = (trigger: InterventionTrigger, priority: 'low' | 'medium' | 'high' | 'critical'): boolean => {
    const now = Date.now();

    // Check cooldown period
    if (now < interventionState.cooldownUntil) return false;

    // Check coaching sensitivity settings
    const timeSinceLastIntervention = interventionState.recentInterventions.length > 0
      ? now - interventionState.recentInterventions[0].startTime
      : Infinity;

    return CoachingContentManager.shouldShowIntervention(
      coachingSensitivity,
      priority,
      timeSinceLastIntervention / 1000 // Convert to seconds
    );
  };

  const triggerIntervention = (trigger: InterventionTrigger, priority: 'low' | 'medium' | 'high' | 'critical') => {
    const intervention: CoachingIntervention = {
      id: `intervention_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: trigger.type,
      priority,
      trigger,
      startTime: Date.now(),
      sessionProgress
    };

    interventionStartTime.current = Date.now();

    setInterventionState(prev => ({
      ...prev,
      currentIntervention: intervention,
      isShowingOverlay: true,
      isPaused: true,
      recentInterventions: [intervention, ...prev.recentInterventions.slice(0, 4)], // Keep last 5
      sessionStats: {
        ...prev.sessionStats,
        totalInterventions: prev.sessionStats.totalInterventions + 1
      }
    }));

    // Pause recording for non-critical interventions
    if (priority !== 'critical' && isRecording && onRecordingPause) {
      onRecordingPause();
    }

    onInterventionStart(intervention);
  };

  const handleInterventionComplete = (outcome: 'completed' | 'skipped' | 'dismissed') => {
    const { currentIntervention } = interventionState;
    if (!currentIntervention) return;

    const duration = Date.now() - interventionStartTime.current;
    const engagementLevel = getEngagementLevel(outcome, duration);
    const effectivenessScore = calculateEffectivenessScore(outcome, duration, currentIntervention.priority);

    const interventionOutcome: InterventionOutcome = {
      interventionId: currentIntervention.id,
      action: outcome,
      duration,
      engagementLevel,
      effectivenessScore
    };

    // Update state
    setInterventionState(prev => ({
      ...prev,
      currentIntervention: undefined,
      isShowingOverlay: false,
      isPaused: false,
      cooldownUntil: Date.now() + getCooldownDuration(outcome, coachingSensitivity),
      sessionStats: {
        ...prev.sessionStats,
        completedInterventions: prev.sessionStats.completedInterventions + (outcome === 'completed' ? 1 : 0),
        skippedInterventions: prev.sessionStats.skippedInterventions + (outcome === 'skipped' ? 1 : 0),
        dismissedInterventions: prev.sessionStats.dismissedInterventions + (outcome === 'dismissed' ? 1 : 0),
        totalEngagementTime: prev.sessionStats.totalEngagementTime + duration
      }
    }));

    // Resume recording
    if (isRecording && onRecordingResume) {
      onRecordingResume();
    }

    onInterventionComplete(currentIntervention.id, interventionOutcome);
  };

  // Helper functions
  const determineTriggerType = (reason: string): CoachingType => {
    if (reason.toLowerCase().includes('pause') || reason.toLowerCase().includes('slow')) {
      return 'pause_reduction';
    }
    if (reason.toLowerCase().includes('fast') || reason.toLowerCase().includes('speed')) {
      return 'speed_training';
    }
    if (reason.toLowerCase().includes('rhythm') || reason.toLowerCase().includes('flow')) {
      return 'rhythm_practice';
    }
    if (reason.toLowerCase().includes('hesitat') || reason.toLowerCase().includes('repeat')) {
      return 'disfluency_awareness';
    }
    return 'general';
  };

  const getQuickTips = (reason: string): string[] => {
    if (reason.toLowerCase().includes('pause')) {
      return ['Take a deep breath', 'Keep speaking steadily', 'Use simple words'];
    }
    if (reason.toLowerCase().includes('fast')) {
      return ['Slow down slightly', 'Focus on clarity', 'Breathe between sentences'];
    }
    if (reason.toLowerCase().includes('rhythm')) {
      return ['Follow a steady beat', 'Stress important words', 'Practice counting rhythm'];
    }
    return ['Take your time', 'Stay relaxed', 'Focus on communication'];
  };

  const getPriorityFromTrigger = (trigger: InterventionTrigger): 'low' | 'medium' | 'high' | 'critical' => {
    if (trigger.priority >= 9) return 'critical';
    if (trigger.priority >= 7) return 'high';
    if (trigger.priority >= 5) return 'medium';
    return 'low';
  };

  const getEngagementLevel = (outcome: string, duration: number): 'high' | 'medium' | 'low' => {
    if (outcome === 'completed' && duration > 10000) return 'high';
    if (outcome === 'completed' || (outcome === 'skipped' && duration > 5000)) return 'medium';
    return 'low';
  };

  const calculateEffectivenessScore = (outcome: string, duration: number, priority: string): number => {
    let baseScore = 0.5;

    if (outcome === 'completed') baseScore = 0.8;
    else if (outcome === 'skipped') baseScore = 0.4;
    else if (outcome === 'dismissed') baseScore = 0.2;

    // Adjust for engagement time
    if (duration > 15000) baseScore += 0.1; // Bonus for long engagement
    if (duration < 2000) baseScore -= 0.2; // Penalty for immediate dismissal

    // Adjust for priority level
    if (priority === 'critical') baseScore += 0.1;

    return Math.max(0, Math.min(1, baseScore));
  };

  const getCooldownDuration = (outcome: string, sensitivity: string): number => {
    const baseCooldown = {
      low: 60000,    // 1 minute
      medium: 30000, // 30 seconds
      high: 15000    // 15 seconds
    }[sensitivity];

    // Adjust based on outcome
    if (outcome === 'dismissed') return baseCooldown * 2; // Longer cooldown if dismissed
    if (outcome === 'completed') return baseCooldown * 0.7; // Shorter cooldown if engaged
    return baseCooldown;
  };

  const renderInterventionOverlay = () => {
    const { currentIntervention, isShowingOverlay } = interventionState;

    if (!isShowingOverlay || !currentIntervention) return null;

    return (
      <CoachingOverlay
        isVisible={true}
        type={currentIntervention.type}
        level={level}
        priority={currentIntervention.priority}
        message={currentIntervention.trigger.message}
        suggestions={currentIntervention.trigger.suggested_exercises}
        sessionProgress={sessionProgress}
        onComplete={() => handleInterventionComplete('completed')}
        onSkip={() => handleInterventionComplete('skipped')}
        onDismiss={() => handleInterventionComplete('dismissed')}
      />
    );
  };

  const renderMetricsDisplay = () => (
    <FluencyMetricsDisplay
      level={level}
      currentMetrics={realtimeState}
      isRecording={isRecording && !interventionState.isPaused}
      compact={true}
      showTargets={true}
    />
  );

  return (
    <div className="space-y-4">
      {/* Metrics Display */}
      {realtimeState && renderMetricsDisplay()}

      {/* Intervention Status */}
      {interventionState.recentInterventions.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-semibold text-blue-800 text-sm">Session Coaching</h4>
            <div className="text-xs text-blue-600">
              {interventionState.sessionStats.totalInterventions} interventions
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="text-center">
              <div className="font-semibold text-green-600">
                {interventionState.sessionStats.completedInterventions}
              </div>
              <div className="text-green-600">Completed</div>
            </div>
            <div className="text-center">
              <div className="font-semibold text-yellow-600">
                {interventionState.sessionStats.skippedInterventions}
              </div>
              <div className="text-yellow-600">Skipped</div>
            </div>
            <div className="text-center">
              <div className="font-semibold text-gray-600">
                {interventionState.sessionStats.dismissedInterventions}
              </div>
              <div className="text-gray-600">Dismissed</div>
            </div>
          </div>

          {interventionState.cooldownUntil > Date.now() && (
            <div className="mt-2 text-xs text-blue-600">
              Next coaching available in {Math.round((interventionState.cooldownUntil - Date.now()) / 1000)}s
            </div>
          )}
        </div>
      )}

      {/* Recording Status */}
      {interventionState.isPaused && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
            <span className="text-sm font-medium text-yellow-800">
              Recording paused for coaching
            </span>
          </div>
        </div>
      )}

      {/* Coaching Overlay */}
      {renderInterventionOverlay()}
    </div>
  );
};

export default InterventionManager;