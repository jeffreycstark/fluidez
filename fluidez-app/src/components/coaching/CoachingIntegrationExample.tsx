/**
 * Coaching Integration Example
 *
 * Example implementation showing how to integrate the real-time coaching system
 * with the existing EnhancedSpeakingFlow and state machine.
 */

import React, { useState, useEffect } from 'react';
import { useMachine } from '@xstate/react';
import { enhancedSpeakingFlowMachine, machineUtils } from '../../machines/enhancedSpeakingFlowMachine';
import { createFluencyAnalyzer, FluencyAnalyzer, RealTimeFluencyState } from '../../lib/fluencyAnalysis';
import { CEFRLevel } from '../../lib/cefrEngine';
import {
  InterventionManager,
  CoachingIntervention,
  InterventionOutcome,
  getRecommendedSensitivity
} from './index';

interface CoachingIntegrationExampleProps {
  learnerId: string;
  targetLevel: CEFRLevel;
  onSessionComplete?: (results: any) => void;
}

export const CoachingIntegrationExample: React.FC<CoachingIntegrationExampleProps> = ({
  learnerId,
  targetLevel,
  onSessionComplete
}) => {
  const [fluencyAnalyzer] = useState(() => createFluencyAnalyzer());
  const [realtimeState, setRealtimeState] = useState<RealTimeFluencyState | null>(null);
  const [sessionStartTime] = useState(Date.now());
  const [interventionLog, setInterventionLog] = useState<(CoachingIntervention & InterventionOutcome)[]>([]);

  // Initialize the enhanced speaking flow machine
  const [machineState, send] = useMachine(enhancedSpeakingFlowMachine, {
    context: {
      learnerId,
      targetLevel,
      fluencyAnalyzer,
      coachingSensitivity: getRecommendedSensitivity(targetLevel),
      analysisEnabled: true
    }
  });

  // Monitor real-time fluency state
  useEffect(() => {
    const updateInterval = setInterval(() => {
      if (machineUtils.isRecording(machineState)) {
        const state = fluencyAnalyzer.getRealTimeState();
        setRealtimeState(state);
      }
    }, 100); // Update every 100ms

    return () => clearInterval(updateInterval);
  }, [fluencyAnalyzer, machineState]);

  // Handle intervention lifecycle
  const handleInterventionStart = (intervention: CoachingIntervention) => {
    console.log('Intervention started:', intervention);

    // Send intervention event to state machine
    send({
      type: 'INTERVENTION_TRIGGERED',
      trigger: intervention.trigger,
      phase: machineState.context.currentPhase
    });
  };

  const handleInterventionComplete = (interventionId: string, outcome: InterventionOutcome) => {
    console.log('Intervention completed:', interventionId, outcome);

    // Find the intervention and merge with outcome
    const intervention = interventionLog.find(i => i.id === interventionId);
    if (intervention) {
      const completedIntervention = { ...intervention, ...outcome };
      setInterventionLog(prev => prev.map(i => i.id === interventionId ? completedIntervention : i));
    }

    // Send completion event to state machine
    send({
      type: outcome.action === 'completed' ? 'COACHING_COMPLETED' :
           outcome.action === 'skipped' ? 'COACHING_SKIPPED' : 'COACHING_DISMISSED',
      interventionId
    });
  };

  const handleRecordingPause = () => {
    // Pause any ongoing recording
    console.log('Pausing recording for intervention');
    // Implementation would depend on your recording system
  };

  const handleRecordingResume = () => {
    // Resume recording after intervention
    console.log('Resuming recording after intervention');
    send({ type: 'RESUME_RECORDING' });
  };

  // Calculate session progress
  const getSessionProgress = (): number => {
    const phases = ['warmup', 'practice1', 'practice2', 'practice3', 'assessment'];
    const currentPhaseIndex = phases.indexOf(machineState.context.currentPhase);
    const phaseProgress = Object.values(machineState.context.phaseProgress)
      .filter(status => status === 'completed').length;

    return Math.min(1, phaseProgress / phases.length);
  };

  // Get current intervention triggers from fluency analysis
  const getInterventionTriggers = () => {
    if (!realtimeState) return [];

    const triggers = [];

    // Convert real-time state to intervention triggers
    if (realtimeState.should_intervene && realtimeState.intervention_reason) {
      triggers.push({
        type: 'general' as const,
        priority: 8,
        message: realtimeState.intervention_reason,
        suggested_exercises: ['Take a breath', 'Maintain steady pace', 'Stay relaxed'],
        trigger_threshold: 1.0,
        current_value: 1.0
      });
    }

    // Add triggers based on metrics thresholds
    if (realtimeState.running_pause_ratio > 0.6) {
      triggers.push({
        type: 'pause_reduction' as const,
        priority: 7,
        message: 'Try to reduce pauses and maintain speaking flow',
        suggested_exercises: ['Use connecting words', 'Practice continuous speech', 'Plan ahead'],
        trigger_threshold: 0.6,
        current_value: realtimeState.running_pause_ratio
      });
    }

    if (realtimeState.current_wpm < 60) {
      triggers.push({
        type: 'speed_training' as const,
        priority: 6,
        message: 'Speaking speed is quite slow - try to increase pace gradually',
        suggested_exercises: ['Practice familiar phrases', 'Build confidence', 'Use shorter sentences'],
        trigger_threshold: 60,
        current_value: realtimeState.current_wpm
      });
    }

    return triggers;
  };

  const renderCurrentPhase = () => {
    const currentPhase = machineState.context.currentPhase;
    const isRecording = machineUtils.isRecording(machineState);
    const isCoaching = machineUtils.isCoaching(machineState);

    return (
      <div className="bg-white rounded-xl p-6 shadow-lg border border-gray-200 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 capitalize">
              {currentPhase.replace(/([A-Z])/g, ' $1').trim()}
            </h2>
            <p className="text-gray-600">
              Enhanced speaking practice with real-time coaching
            </p>
          </div>

          <div className="flex items-center space-x-2">
            {isRecording && (
              <div className="flex items-center space-x-2 bg-red-100 px-3 py-1 rounded-full">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                <span className="text-red-700 text-sm font-medium">Recording</span>
              </div>
            )}

            {isCoaching && (
              <div className="flex items-center space-x-2 bg-blue-100 px-3 py-1 rounded-full">
                <div className="w-2 h-2 bg-blue-500 rounded-full" />
                <span className="text-blue-700 text-sm font-medium">Coaching</span>
              </div>
            )}
          </div>
        </div>

        {/* Phase Progress */}
        <div className="mb-4">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>Session Progress</span>
            <span>{Math.round(getSessionProgress() * 100)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${getSessionProgress() * 100}%` }}
            />
          </div>
        </div>

        {/* Phase Controls */}
        <div className="flex space-x-3">
          {!isRecording && !isCoaching && (
            <button
              onClick={() => send({ type: 'BEGIN_RECORDING', phase: currentPhase })}
              className="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg font-medium hover:from-blue-600 hover:to-blue-700 transition-all transform hover:scale-105"
            >
              Start Recording
            </button>
          )}

          {isRecording && (
            <button
              onClick={() => send({ type: 'RECORDING_COMPLETE', data: {
                phase: currentPhase,
                duration: 30, // Mock duration
                storageKey: 'mock-key',
                pauseRatio: realtimeState?.running_pause_ratio || 0.3
              }})}
              className="px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg font-medium hover:from-red-600 hover:to-red-700 transition-all transform hover:scale-105"
            >
              Stop Recording
            </button>
          )}

          <button
            onClick={() => send({ type: 'END_SESSION' })}
            className="px-4 py-3 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
          >
            End Session
          </button>
        </div>
      </div>
    );
  };

  const renderSessionStats = () => {
    const { sessionAnalytics, coachingHistory } = machineState.context;

    return (
      <div className="bg-gray-50 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Session Statistics</h3>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-blue-600">
              {Math.floor((Date.now() - sessionStartTime) / 1000 / 60)}
            </div>
            <div className="text-sm text-gray-600">Minutes</div>
          </div>

          <div className="bg-white p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-green-600">
              {sessionAnalytics.interventionCount}
            </div>
            <div className="text-sm text-gray-600">Interventions</div>
          </div>

          <div className="bg-white p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-purple-600">
              {coachingHistory.filter(i => i.userResponse === 'completed').length}
            </div>
            <div className="text-sm text-gray-600">Completed</div>
          </div>

          <div className="bg-white p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-orange-600">
              {sessionAnalytics.achievements.length}
            </div>
            <div className="text-sm text-gray-600">Achievements</div>
          </div>
        </div>

        {sessionAnalytics.achievements.length > 0 && (
          <div className="mt-4 p-4 bg-yellow-50 rounded-lg">
            <h4 className="font-semibold text-yellow-800 mb-2">🎉 Achievements</h4>
            <div className="flex flex-wrap gap-2">
              {sessionAnalytics.achievements.map((achievement, index) => (
                <span key={index} className="bg-yellow-200 text-yellow-800 px-2 py-1 rounded-full text-sm">
                  {achievement}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Enhanced Speaking Practice with Real-time Coaching
        </h1>
        <p className="text-gray-600">
          CEFR {targetLevel} level practice with intelligent intervention system
        </p>
      </div>

      {/* Current Phase */}
      {renderCurrentPhase()}

      {/* Intervention Manager */}
      <InterventionManager
        level={targetLevel}
        isRecording={machineUtils.isRecording(machineState)}
        realtimeState={realtimeState || undefined}
        interventionTriggers={getInterventionTriggers()}
        coachingSensitivity={machineState.context.coachingSensitivity}
        sessionProgress={getSessionProgress()}
        onInterventionStart={handleInterventionStart}
        onInterventionComplete={handleInterventionComplete}
        onRecordingPause={handleRecordingPause}
        onRecordingResume={handleRecordingResume}
        disabled={!machineUtils.isRecording(machineState)}
      />

      {/* Session Statistics */}
      {renderSessionStats()}

      {/* Debug Information */}
      {process.env.NODE_ENV === 'development' && (
        <div className="bg-gray-100 p-4 rounded-lg">
          <details>
            <summary className="font-semibold cursor-pointer">Debug Information</summary>
            <div className="mt-2 space-y-2 text-sm">
              <div>
                <strong>Machine State:</strong> {JSON.stringify(machineState.value)}
              </div>
              <div>
                <strong>Current Phase:</strong> {machineState.context.currentPhase}
              </div>
              <div>
                <strong>Real-time Metrics:</strong> {JSON.stringify(realtimeState, null, 2)}
              </div>
              <div>
                <strong>Available Triggers:</strong> {getInterventionTriggers().length}
              </div>
            </div>
          </details>
        </div>
      )}
    </div>
  );
};

export default CoachingIntegrationExample;