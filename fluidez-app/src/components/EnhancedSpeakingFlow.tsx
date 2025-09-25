/**
 * Enhanced Speaking Flow Component
 *
 * React component that integrates the enhanced speaking flow state machine with
 * existing components like EnhancedRecorder, providing real-time coaching and
 * comprehensive assessment capabilities.
 */

import React, { useEffect, useState, useRef } from 'react';
import { useMachine } from '@xstate/react';
import { useNavigate } from 'react-router-dom';
import {
  enhancedSpeakingFlowMachine,
  createEnhancedSpeakingFlowService,
  machineUtils,
  EnhancedSpeakingContext,
  SpeakingPhase,
  CoachingType
} from '../machines/enhancedSpeakingFlowMachine';
import {
  setupRealTimeFluencyIntegration,
  createEnhancedRecorderWithFluencyAnalysis,
  assessRecordingWithCEFR
} from '../machines/enhancedSpeakingFlowActions';
import { createFluencyAnalyzer } from '../lib/fluencyAnalysis';
import { EnhancedRecorder } from './EnhancedRecorder';
import { realtimeManager, NLPMetrics } from '../lib/realtimeSubscription';

// ===== COACHING COMPONENTS =====

interface CoachingInterventionProps {
  type: CoachingType;
  message: string;
  suggestions: string[];
  onComplete: () => void;
  onSkip: () => void;
  onDismiss: () => void;
}

const CoachingIntervention: React.FC<CoachingInterventionProps> = ({
  type,
  message,
  suggestions,
  onComplete,
  onSkip,
  onDismiss
}) => {
  const getIcon = () => {
    switch (type) {
      case 'pause_reduction': return '⏸️';
      case 'speed_training': return '⚡';
      case 'rhythm_practice': return '🎵';
      case 'disfluency_awareness': return '💭';
      default: return '💡';
    }
  };

  const getTitle = () => {
    switch (type) {
      case 'pause_reduction': return 'Pause Coaching';
      case 'speed_training': return 'Speed Training';
      case 'rhythm_practice': return 'Rhythm Practice';
      case 'disfluency_awareness': return 'Fluency Focus';
      default: return 'Coaching Tip';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
        <div className="text-center mb-4">
          <div className="text-4xl mb-2">{getIcon()}</div>
          <h3 className="text-xl font-bold text-gray-800">{getTitle()}</h3>
        </div>

        <div className="mb-4">
          <p className="text-gray-700 mb-3">{message}</p>

          {suggestions.length > 0 && (
            <div className="bg-blue-50 p-3 rounded-lg">
              <h4 className="font-semibold text-sm text-blue-800 mb-2">Quick Tips:</h4>
              <ul className="text-sm text-blue-700 space-y-1">
                {suggestions.map((suggestion, index) => (
                  <li key={index} className="flex items-start">
                    <span className="text-blue-500 mr-2">•</span>
                    {suggestion}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex gap-2 justify-end">
          <button
            onClick={onDismiss}
            className="px-3 py-2 text-gray-600 hover:text-gray-800 text-sm"
          >
            Not now
          </button>
          <button
            onClick={onSkip}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm"
          >
            Skip
          </button>
          <button
            onClick={onComplete}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm"
          >
            Got it!
          </button>
        </div>
      </div>
    </div>
  );
};

// ===== PROGRESS INDICATOR =====

interface ProgressIndicatorProps {
  phases: Array<{
    phase: SpeakingPhase;
    status: 'pending' | 'recording' | 'completed';
    completed: boolean;
  }>;
  currentPhase: SpeakingPhase;
}

const ProgressIndicator: React.FC<ProgressIndicatorProps> = ({ phases, currentPhase }) => {
  const getPhaseIcon = (phase: SpeakingPhase) => {
    switch (phase) {
      case 'warmup': return '🏃';
      case 'practice1': return '🎯';
      case 'practice2': return '💪';
      case 'practice3': return '🚀';
      case 'assessment': return '📊';
      default: return '⭐';
    }
  };

  const getPhaseTitle = (phase: SpeakingPhase) => {
    switch (phase) {
      case 'warmup': return 'Warm-up';
      case 'practice1': return 'Practice 1';
      case 'practice2': return 'Practice 2';
      case 'practice3': return 'Practice 3';
      case 'assessment': return 'Assessment';
      default: return phase;
    }
  };

  return (
    <div className="flex justify-center mb-6">
      <div className="flex items-center space-x-4">
        {phases.map((phaseInfo, index) => (
          <div key={phaseInfo.phase} className="flex items-center">
            <div className={`
              flex items-center justify-center w-12 h-12 rounded-full border-2 text-sm
              ${phaseInfo.completed ? 'bg-green-100 border-green-500 text-green-700' :
                phaseInfo.phase === currentPhase ? 'bg-blue-100 border-blue-500 text-blue-700' :
                'bg-gray-100 border-gray-300 text-gray-500'}
            `}>
              {phaseInfo.completed ? '✅' : getPhaseIcon(phaseInfo.phase)}
            </div>
            <div className="ml-2 text-center">
              <div className="text-xs font-medium">{getPhaseTitle(phaseInfo.phase)}</div>
              {phaseInfo.status === 'recording' && (
                <div className="text-xs text-blue-600 animate-pulse">Recording...</div>
              )}
            </div>
            {index < phases.length - 1 && (
              <div className={`
                w-8 h-0.5 mx-4
                ${phaseInfo.completed ? 'bg-green-500' : 'bg-gray-300'}
              `} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ===== REAL-TIME COACHING INDICATOR =====

interface RealtimeCoachingProps {
  isAnalyzing: boolean;
  currentWPM: number;
  pauseRatio: number;
  interventionMessage?: string;
}

const RealtimeCoaching: React.FC<RealtimeCoachingProps> = ({
  isAnalyzing,
  currentWPM,
  pauseRatio,
  interventionMessage
}) => {
  if (!isAnalyzing) return null;

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center">
          <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse mr-2"></div>
          <span className="text-sm font-medium text-blue-800">Live Analysis</span>
        </div>
        <div className="text-xs text-blue-600">
          {Math.round(currentWPM)} WPM • {Math.round(pauseRatio * 100)}% pauses
        </div>
      </div>

      {interventionMessage && (
        <div className="bg-yellow-100 border border-yellow-300 rounded p-2 text-sm text-yellow-800">
          💡 {interventionMessage}
        </div>
      )}
    </div>
  );
};

// ===== MAIN COMPONENT =====

interface EnhancedSpeakingFlowProps {
  learnerId: string;
  targetLevel?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  onComplete?: (results: any) => void;
  onExit?: () => void;
}

export const EnhancedSpeakingFlow: React.FC<EnhancedSpeakingFlowProps> = ({
  learnerId,
  targetLevel = 'B1',
  onComplete,
  onExit
}) => {
  const navigate = useNavigate();
  const [state, send] = useMachine(enhancedSpeakingFlowMachine);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const fluencyAnalyzerRef = useRef<any>(null);
  const recorderRef = useRef<any>(null);

  const context = state.context as EnhancedSpeakingContext;
  const currentPhase = machineUtils.getCurrentPhase(context);
  const phaseProgress = machineUtils.getPhaseProgress(context);
  const coachingStats = machineUtils.getCoachingStats(context);
  const isRecording = machineUtils.isRecording(state);
  const isCoaching = machineUtils.isCoaching(state);

  // Initialize session
  useEffect(() => {
    if (state.matches('idle')) {
      const newAttemptId = `attempt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      setAttemptId(newAttemptId);

      // Store service globally for actions
      (globalThis as any).enhancedSpeakingFlowService = { send, state };

      send({
        type: 'START_SESSION',
        attemptId: newAttemptId,
        learnerId,
        targetLevel
      });
    }
  }, [state.value, learnerId, targetLevel]);

  // Setup realtime NLP metrics subscription
  useEffect(() => {
    if (!attemptId) return;

    const unsubscribe = realtimeManager.subscribeToNLPMetrics(
      attemptId,
      (metrics: NLPMetrics) => {
        console.log('NLP Metrics received:', metrics);
        send({
          type: 'NLP_METRICS_RECEIVED',
          metrics,
          phase: currentPhase
        });
      }
    );

    setRealtimeConnected(true);
    return () => {
      unsubscribe();
      setRealtimeConnected(false);
    };
  }, [attemptId, currentPhase]);

  // Handle recording completion
  const handleRecordingComplete = async (data: {
    pauseRatio: number;
    storageKey: string;
    transcript?: string;
    duration: number;
  }) => {
    const recordingData = {
      phase: currentPhase,
      ...data,
      timestamp: new Date().toISOString()
    };

    send({
      type: 'RECORDING_COMPLETE',
      data: recordingData
    });

    // Perform fluency analysis if analyzer is available
    if (fluencyAnalyzerRef.current && data.duration > 5) {
      try {
        // This would integrate with actual audio buffer from recorder
        const mockAudioBuffer = new AudioBuffer({
          length: data.duration * 16000,
          sampleRate: 16000,
          numberOfChannels: 1
        });

        const fluencyMetrics = await fluencyAnalyzerRef.current.analyzeFluency(
          mockAudioBuffer,
          targetLevel,
          data.transcript
        );

        send({
          type: 'FLUENCY_ANALYSIS_COMPLETE',
          metrics: fluencyMetrics,
          phase: currentPhase
        });
      } catch (error) {
        console.error('Fluency analysis failed:', error);
        send({ type: 'HANDLE_ERROR', error: 'Fluency analysis failed' });
      }
    }
  };

  // Handle coaching interventions
  const handleCoachingComplete = (interventionId: string) => {
    send({ type: 'COACHING_COMPLETED', interventionId });
  };

  const handleCoachingSkip = (interventionId: string) => {
    send({ type: 'COACHING_SKIPPED', interventionId });
  };

  const handleCoachingDismiss = (interventionId: string) => {
    send({ type: 'COACHING_DISMISSED', interventionId });
  };

  // Handle session completion
  useEffect(() => {
    if (state.matches('complete')) {
      const results = {
        attemptId,
        finalAssessment: context.finalAssessment,
        sessionAnalytics: context.sessionAnalytics,
        coachingStats,
        phaseProgress
      };

      if (onComplete) {
        onComplete(results);
      } else {
        navigate('/results', { state: results });
      }
    }
  }, [state.value, context.finalAssessment, context.sessionAnalytics]);

  // Render different states
  const renderCurrentState = () => {
    if (state.matches('initializing')) {
      return (
        <div className="text-center py-12">
          <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold mb-2">Initializing Enhanced Assessment</h2>
          <p className="text-gray-600">Setting up real-time analysis and coaching features...</p>
        </div>
      );
    }

    if (state.matches('introduction')) {
      return (
        <div className="max-w-2xl mx-auto text-center py-8">
          <h1 className="text-3xl font-bold mb-6">Enhanced Speaking Assessment</h1>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">What to expect:</h2>
            <div className="grid md:grid-cols-2 gap-4 text-left">
              <div className="flex items-start">
                <span className="text-2xl mr-3">🎯</span>
                <div>
                  <h3 className="font-semibold">Real-time Coaching</h3>
                  <p className="text-sm text-gray-600">Get helpful feedback while you speak</p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-2xl mr-3">📊</span>
                <div>
                  <h3 className="font-semibold">CEFR Assessment</h3>
                  <p className="text-sm text-gray-600">Professional level evaluation</p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-2xl mr-3">📈</span>
                <div>
                  <h3 className="font-semibold">Progress Tracking</h3>
                  <p className="text-sm text-gray-600">See your improvement over time</p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-2xl mr-3">🚀</span>
                <div>
                  <h3 className="font-semibold">Adaptive Learning</h3>
                  <p className="text-sm text-gray-600">Personalized coaching recommendations</p>
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={() => send({ type: 'CONTINUE' })}
            className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-medium"
          >
            Start Assessment
          </button>
        </div>
      );
    }

    if (state.matches('fallback') || state.matches('basicRecording')) {
      return (
        <div className="max-w-2xl mx-auto text-center py-8">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-6">
            <h2 className="text-xl font-semibold text-yellow-800 mb-2">Basic Mode</h2>
            <p className="text-yellow-700">
              Advanced features are unavailable. Using simplified recording mode.
            </p>
          </div>
          <EnhancedRecorder
            attemptId={attemptId!}
            duration={120}
            onComplete={handleRecordingComplete}
            showVisualizer={true}
          />
        </div>
      );
    }

    if (state.matches('results')) {
      return (
        <div className="max-w-4xl mx-auto py-8">
          <h1 className="text-3xl font-bold text-center mb-8">Assessment Results</h1>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4">CEFR Level Assessment</h2>
              <div className="text-center">
                <div className="text-4xl font-bold text-blue-600 mb-2">
                  {context.finalAssessment?.level || 'B1'}
                </div>
                <div className="text-sm text-gray-600">
                  Confidence: {Math.round((context.finalAssessment?.confidence || 0.5) * 100)}%
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4">Session Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Recording Time:</span>
                  <span>{Math.round(context.sessionAnalytics.totalRecordingTime / 60)}m</span>
                </div>
                <div className="flex justify-between">
                  <span>Coaching Interventions:</span>
                  <span>{coachingStats.totalInterventions}</span>
                </div>
                <div className="flex justify-between">
                  <span>Phases Completed:</span>
                  <span>{phaseProgress.filter(p => p.completed).length}/{phaseProgress.length}</span>
                </div>
              </div>
            </div>

            {context.sessionAnalytics.achievements.length > 0 && (
              <div className="md:col-span-2 bg-green-50 border border-green-200 rounded-lg p-6">
                <h2 className="text-xl font-semibold text-green-800 mb-4">🏆 Achievements</h2>
                <div className="flex flex-wrap gap-2">
                  {context.sessionAnalytics.achievements.map((achievement, index) => (
                    <span key={index} className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm">
                      {achievement}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {context.sessionAnalytics.nextSessionRecommendations.length > 0 && (
              <div className="md:col-span-2 bg-blue-50 border border-blue-200 rounded-lg p-6">
                <h2 className="text-xl font-semibold text-blue-800 mb-4">📋 Next Session Recommendations</h2>
                <ul className="space-y-2">
                  {context.sessionAnalytics.nextSessionRecommendations.map((rec, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-blue-500 mr-2">•</span>
                      <span className="text-blue-700 text-sm">{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="text-center mt-8">
            <button
              onClick={() => send({ type: 'END_SESSION' })}
              className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-medium"
            >
              Complete Session
            </button>
          </div>
        </div>
      );
    }

    // Default recording interface for active phases
    return (
      <div className="max-w-4xl mx-auto py-8">
        <ProgressIndicator phases={phaseProgress} currentPhase={currentPhase} />

        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-semibold mb-2">
              {currentPhase === 'warmup' && 'Warm-up Recording'}
              {currentPhase === 'practice1' && 'Practice Session 1'}
              {currentPhase === 'practice2' && 'Practice Session 2'}
              {currentPhase === 'practice3' && 'Practice Session 3'}
              {currentPhase === 'assessment' && 'Final Assessment'}
            </h2>
            <p className="text-gray-600">
              {currentPhase === 'warmup' && 'Speak naturally for 20 seconds to establish your baseline.'}
              {currentPhase.startsWith('practice') && 'Practice speaking with real-time coaching assistance.'}
              {currentPhase === 'assessment' && 'Final recording for your CEFR level assessment.'}
            </p>
          </div>

          {context.realtimeState && (
            <RealtimeCoaching
              isAnalyzing={context.analysisEnabled}
              currentWPM={context.realtimeState.current_wpm}
              pauseRatio={context.realtimeState.running_pause_ratio}
              interventionMessage={context.realtimeState.intervention_reason}
            />
          )}

          <EnhancedRecorder
            attemptId={attemptId!}
            duration={currentPhase === 'warmup' ? 20 :
                     currentPhase === 'assessment' ? 120 :
                     currentPhase === 'practice3' ? 90 : 60}
            onComplete={handleRecordingComplete}
            showVisualizer={true}
          />
        </div>

        <div className="text-center text-sm text-gray-500">
          Phase {phaseProgress.findIndex(p => p.phase === currentPhase) + 1} of {phaseProgress.length}
          {context.analysisEnabled && ' • Real-time coaching enabled'}
          {realtimeConnected && ' • Connected to analysis engine'}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4">
        {/* Header with exit option */}
        <div className="flex justify-between items-center py-4">
          <h1 className="text-lg font-semibold">Enhanced Speaking Assessment</h1>
          <button
            onClick={onExit || (() => navigate('/'))}
            className="text-gray-500 hover:text-gray-700 px-4 py-2"
          >
            Exit
          </button>
        </div>

        {/* Main content */}
        {renderCurrentState()}

        {/* Coaching intervention overlay */}
        {isCoaching && context.pendingIntervention && (
          <CoachingIntervention
            type={context.pendingIntervention.type}
            message={context.pendingIntervention.trigger.message}
            suggestions={context.pendingIntervention.trigger.suggested_exercises}
            onComplete={() => handleCoachingComplete(context.pendingIntervention!.id)}
            onSkip={() => handleCoachingSkip(context.pendingIntervention!.id)}
            onDismiss={() => handleCoachingDismiss(context.pendingIntervention!.id)}
          />
        )}

        {/* Debug info in development */}
        {process.env.NODE_ENV === 'development' && (
          <div className="fixed bottom-4 right-4 bg-black text-white p-2 rounded text-xs max-w-xs">
            <div>State: {JSON.stringify(state.value)}</div>
            <div>Phase: {currentPhase}</div>
            <div>Errors: {context.errors.length}</div>
            <div>Fallback: {context.fallbackMode ? 'Yes' : 'No'}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EnhancedSpeakingFlow;