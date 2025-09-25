/**
 * Speaking Flow Practice - Production Component
 *
 * Complete integration of Phase 2B enhanced speaking flow system with:
 * - XState machine for sophisticated flow control
 * - Real-time fluency analysis with coaching interventions
 * - CEFR-aligned assessment and progress tracking
 * - Comprehensive error handling and fallback strategies
 */

import { useEffect, useState, useCallback } from 'react';
import { useMachine } from '@xstate/react';
import {
  enhancedSpeakingFlowMachine,
  type EnhancedSpeakingContext,
  type SpeakingPhase,
  machineUtils
} from '../machines/enhancedSpeakingFlowMachine';
// import { getRecommendedSensitivity } from './coaching';
import { EnhancedRecorder } from './EnhancedRecorder';
import { createFluencyAnalyzer, FluencyAnalyzer } from '../lib/fluencyAnalysis';
import { type CEFRLevel } from '../lib/cefrEngine';
import './SpeakingFlowPractice.css';

interface SpeakingFlowPracticeProps {
  learnerId?: string;
  targetLevel?: CEFRLevel;
  onComplete?: (results: any) => void;
  onExit?: () => void;
}

export function SpeakingFlowPractice({
  learnerId = 'demo-learner',
  targetLevel = 'B1',
  onComplete,
  onExit
}: SpeakingFlowPracticeProps) {
  const [fluencyAnalyzer, setFluencyAnalyzer] = useState<FluencyAnalyzer | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize the XState machine with default configuration
  const [state, send] = useMachine(enhancedSpeakingFlowMachine);

  // Initialize fluency analyzer and session
  useEffect(() => {
    const initializeSession = async () => {
      try {
        // Create fluency analyzer
        const analyzer = createFluencyAnalyzer();
        setFluencyAnalyzer(analyzer);

        // Store machine service globally for actions to access
        (globalThis as any).enhancedSpeakingFlowService = { send, state };

        // Start the session
        send({
          type: 'START_SESSION',
          attemptId: `attempt_${Date.now()}`,
          learnerId,
          targetLevel
        });

        setIsInitialized(true);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to initialize session';
        setError(errorMessage);
        console.error('Session initialization error:', err);
      }
    };

    initializeSession();

    return () => {
      // Cleanup
      if (fluencyAnalyzer) {
        fluencyAnalyzer.stopRealTimeAnalysis();
      }
      delete (globalThis as any).enhancedSpeakingFlowService;
    };
  }, [learnerId, targetLevel, send]);

  // Handle recording completion
  const handleRecordingComplete = useCallback((
    pauseRatio: number,
    storageKey: string,
    _jobId: string | null
  ) => {
    const currentPhase = state.context.currentPhase;

    send({
      type: 'RECORDING_COMPLETE',
      data: {
        phase: currentPhase,
        duration: getPhaseDuration(currentPhase),
        storageKey,
        pauseRatio,
        transcript: undefined // Will be filled by processing
      }
    });
  }, [send, state.context.currentPhase]);

  // Handle session completion
  useEffect(() => {
    if (state.matches('complete') && onComplete) {
      onComplete({
        finalAssessment: state.context.finalAssessment,
        sessionAnalytics: state.context.sessionAnalytics,
        progressMetrics: state.context.progressMetrics
      });
    }
  }, [state, onComplete]);

  // Error boundary
  if (error) {
    return <ErrorFallback error={error} onRetry={() => window.location.reload()} onExit={onExit} />;
  }

  // Loading state
  if (!isInitialized) {
    return <LoadingScreen />;
  }

  // Main flow rendering based on machine state
  return (
    <div className="speaking-flow-practice">
      {/* Progress Indicator */}
      <ProgressHeader context={state.context} currentState={state.value} />

      {/* Main Content Area */}
      <div className="main-content">
        {state.matches('introduction') && (
          <IntroductionScreen
            targetLevel={targetLevel}
            currentLevel={state.context.currentLevel}
            onContinue={() => send({ type: 'CONTINUE' })}
          />
        )}

        {(state.matches('warmup') || state.matches('practice') || state.matches('assessment')) && (
          <RecordingPhaseScreen
            state={state}
            context={state.context}
            onStartRecording={(phase) => send({ type: 'BEGIN_RECORDING', phase })}
            onRecordingComplete={handleRecordingComplete}
            fluencyAnalyzer={fluencyAnalyzer}
            machineService={{ send, state }}
          />
        )}

        {state.matches('results') && (
          <ResultsScreen
            context={state.context}
            onComplete={() => send({ type: 'END_SESSION' })}
            onExit={onExit}
          />
        )}

        {state.matches('error') && (
          <ErrorScreen
            errors={state.context.errors}
            onRetry={(phase) => send({ type: 'RETRY_PHASE', phase })}
            onFallback={() => send({ type: 'ENABLE_FALLBACK_MODE' })}
            onExit={() => send({ type: 'END_SESSION' })}
          />
        )}

        {state.matches('fallback') && (
          <FallbackScreen
            context={state.context}
            onStartBasicRecording={() => send({ type: 'BEGIN_RECORDING' })}
            onRecordingComplete={handleRecordingComplete}
          />
        )}
      </div>

      {/* Coaching Overlay - Placeholder */}
      {machineUtils.isCoaching(state) && state.context.pendingIntervention && (
        <div className="intervention-overlay">
          <div className="coaching-popup">
            <h3>🎯 Coaching Moment</h3>
            <p>{state.context.pendingIntervention.trigger.message}</p>
            <div className="coaching-actions">
              <button
                className="action-button primary"
                onClick={() => send({ type: 'COACHING_COMPLETED', interventionId: state.context.pendingIntervention?.id || '' })}
              >
                Got it! Continue
              </button>
              <button
                className="action-button secondary"
                onClick={() => send({ type: 'COACHING_SKIPPED', interventionId: state.context.pendingIntervention?.id || '' })}
              >
                Skip for now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fluency Metrics Display - Placeholder */}
      {machineUtils.isRecording(state) && state.context.realtimeState && (
        <div className="metrics-overlay">
          <div className="metrics-card">
            <h4>Real-time Metrics</h4>
            <div className="metric">
              <span>Fluency: {((state.context.realtimeState as any).currentFluencyScore * 100 || 0).toFixed(0)}%</span>
            </div>
            <div className="metric">
              <span>Pace: {(state.context.realtimeState as any).speakingRate || 0} wpm</span>
            </div>
          </div>
        </div>
      )}

      {/* Debug Panel (development only) */}
      {process.env.NODE_ENV === 'development' && (
        <DebugPanel state={state} context={state.context} />
      )}
    </div>
  );
}

// ===== COMPONENT DEFINITIONS =====

function ProgressHeader({
  context,
  currentState: _currentState
}: {
  context: EnhancedSpeakingContext;
  currentState: any;
}) {
  const progress = machineUtils.getPhaseProgress(context);
  const completedCount = progress.filter(p => p.completed).length;
  const totalPhases = progress.length;
  const progressPercent = (completedCount / totalPhases) * 100;

  return (
    <div className="progress-header">
      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      <div className="progress-info">
        <span className="phase-indicator">
          {getPhaseDisplayName(context.currentPhase)}
          ({completedCount + 1} of {totalPhases})
        </span>
        <span className="level-indicator">
          Target: {context.targetLevel} | Current: {context.currentLevel || 'Assessing...'}
        </span>
      </div>
    </div>
  );
}

function IntroductionScreen({
  targetLevel,
  currentLevel,
  onContinue
}: {
  targetLevel: CEFRLevel;
  currentLevel?: CEFRLevel;
  onContinue: () => void;
}) {
  return (
    <div className="introduction-screen">
      <div className="intro-content">
        <h1>🎯 Enhanced Speaking Practice</h1>
        <p className="intro-description">
          Welcome to your personalized fluency training session. This advanced system provides
          real-time coaching to help you improve your speaking fluency.
        </p>

        <div className="session-info">
          <div className="info-card">
            <h3>📈 Your Journey</h3>
            <p>Current Level: <strong>{currentLevel || 'Determining...'}</strong></p>
            <p>Target Level: <strong>{targetLevel}</strong></p>
          </div>

          <div className="info-card">
            <h3>🎪 What's New</h3>
            <ul>
              <li>Real-time coaching during practice</li>
              <li>Advanced fluency analysis</li>
              <li>CEFR-aligned assessment</li>
              <li>Personalized improvement recommendations</li>
            </ul>
          </div>
        </div>

        <div className="session-phases">
          <h3>📋 Session Structure</h3>
          <div className="phases-list">
            <PhasePreview phase="warmup" duration={20} description="Baseline recording" />
            <PhasePreview phase="practice1" duration={60} description="Basic practice with coaching" />
            <PhasePreview phase="practice2" duration={60} description="Intermediate practice" />
            <PhasePreview phase="practice3" duration={90} description="Advanced practice" />
            <PhasePreview phase="assessment" duration={120} description="Final assessment" />
          </div>
        </div>

        <button
          className="continue-button primary"
          onClick={onContinue}
        >
          Start Your Practice Session →
        </button>
      </div>
    </div>
  );
}

function PhasePreview({
  phase,
  duration,
  description
}: {
  phase: string;
  duration: number;
  description: string;
}) {
  return (
    <div className="phase-preview">
      <div className="phase-icon">{getPhaseIcon(phase)}</div>
      <div className="phase-details">
        <span className="phase-name">{getPhaseDisplayName(phase)}</span>
        <span className="phase-duration">{duration}s</span>
      </div>
      <span className="phase-description">{description}</span>
    </div>
  );
}

function RecordingPhaseScreen({
  state,
  context,
  onStartRecording,
  onRecordingComplete,
  fluencyAnalyzer: _fluencyAnalyzer,
  machineService: _machineService
}: {
  state: any;
  context: EnhancedSpeakingContext;
  onStartRecording: (phase: SpeakingPhase) => void;
  onRecordingComplete: (pauseRatio: number, storageKey: string, jobId: string | null) => void;
  fluencyAnalyzer: FluencyAnalyzer | null;
  machineService: any;
}) {
  const currentPhase = context.currentPhase;
  const duration = getPhaseDuration(currentPhase);
  const isRecording = machineUtils.isRecording(state);
  const isCoaching = machineUtils.isCoaching(state);

  return (
    <div className="recording-phase-screen">
      <div className="phase-header">
        <h2>{getPhaseIcon(currentPhase)} {getPhaseDisplayName(currentPhase)}</h2>
        <p className="phase-instruction">
          {getPhaseInstructions(currentPhase, context.targetLevel)}
        </p>
      </div>

      <div className="recording-area">
        {context.attemptId && (
          <EnhancedRecorder
            attemptId={context.attemptId}
            duration={duration}
            onComplete={onRecordingComplete}
          />
        )}

        {!isRecording && !isCoaching && (
          <div className="recording-controls">
            <button
              className="record-button"
              onClick={() => onStartRecording(currentPhase)}
            >
              🎤 Start Recording ({duration}s)
            </button>
          </div>
        )}
      </div>

      {/* Real-time coaching overlay when active - Placeholder */}
      {isCoaching && context.pendingIntervention && (
        <div className="coaching-overlay-inline">
          <div className="coaching-popup">
            <h4>🎯 {context.pendingIntervention.type}</h4>
            <p>{context.pendingIntervention.trigger.message}</p>
            <button
              className="action-button primary"
              onClick={() => console.log('Resume recording')}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Phase-specific tips */}
      <div className="phase-tips">
        <h4>💡 Tips for this phase:</h4>
        <ul>
          {getPhaseTips(currentPhase).map((tip, index) => (
            <li key={index}>{tip}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ResultsScreen({
  context,
  onComplete,
  onExit
}: {
  context: EnhancedSpeakingContext;
  onComplete: () => void;
  onExit?: () => void;
}) {
  const coachingStats = machineUtils.getCoachingStats(context);
  const finalAssessment = context.finalAssessment;
  const analytics = context.sessionAnalytics;

  return (
    <div className="results-screen">
      <div className="results-header">
        <h1>🎉 Session Complete!</h1>
        <p>Great work on your speaking practice session.</p>
      </div>

      <div className="results-grid">
        {/* CEFR Assessment */}
        {finalAssessment && (
          <div className="result-card assessment-card">
            <h3>📊 Your Assessment</h3>
            <div className="level-result">
              <span className="level">{finalAssessment.level}</span>
              <span className="confidence">
                {Math.round(finalAssessment.confidence * 100)}% confidence
              </span>
            </div>
            {context.currentLevel !== finalAssessment.level && (
              <div className="level-change">
                🎯 Level progression detected!
              </div>
            )}
          </div>
        )}

        {/* Session Statistics */}
        <div className="result-card stats-card">
          <h3>📈 Session Statistics</h3>
          <div className="stats-grid">
            <div className="stat">
              <span className="stat-value">{Math.round(analytics.totalRecordingTime / 60)}</span>
              <span className="stat-label">Minutes Practiced</span>
            </div>
            <div className="stat">
              <span className="stat-value">{coachingStats.totalInterventions}</span>
              <span className="stat-label">Coaching Moments</span>
            </div>
            <div className="stat">
              <span className="stat-value">{analytics.achievements.length}</span>
              <span className="stat-label">Achievements</span>
            </div>
          </div>
        </div>

        {/* Achievements */}
        {analytics.achievements.length > 0 && (
          <div className="result-card achievements-card">
            <h3>🏆 Achievements</h3>
            <div className="achievements-list">
              {analytics.achievements.map((achievement, index) => (
                <div key={index} className="achievement-item">
                  🌟 {achievement}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Improvements */}
        {analytics.improvementAreas.length > 0 && (
          <div className="result-card improvements-card">
            <h3>📈 Improvements This Session</h3>
            <ul className="improvements-list">
              {analytics.improvementAreas.map((improvement, index) => (
                <li key={index}>{improvement}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Next Steps */}
        <div className="result-card recommendations-card">
          <h3>🚀 Next Session Recommendations</h3>
          <ul className="recommendations-list">
            {analytics.nextSessionRecommendations.map((rec, index) => (
              <li key={index}>{rec}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="results-actions">
        <button className="action-button primary" onClick={onComplete}>
          Continue Learning →
        </button>
        {onExit && (
          <button className="action-button secondary" onClick={onExit}>
            ← Back to Home
          </button>
        )}
      </div>
    </div>
  );
}

function ErrorScreen({
  errors,
  onRetry,
  onFallback,
  onExit
}: {
  errors: string[];
  onRetry: (phase: SpeakingPhase) => void;
  onFallback: () => void;
  onExit: () => void;
}) {
  return (
    <div className="error-screen">
      <div className="error-content">
        <h2>⚠️ Technical Issues</h2>
        <p>We encountered some technical difficulties with the advanced features.</p>

        <div className="error-details">
          {errors.map((error, index) => (
            <div key={index} className="error-item">
              {error}
            </div>
          ))}
        </div>

        <div className="error-actions">
          <button
            className="action-button primary"
            onClick={() => onRetry('practice1')}
          >
            🔄 Retry with Advanced Features
          </button>
          <button
            className="action-button secondary"
            onClick={onFallback}
          >
            📝 Continue with Basic Mode
          </button>
          <button
            className="action-button tertiary"
            onClick={onExit}
          >
            ← Exit Session
          </button>
        </div>
      </div>
    </div>
  );
}

function FallbackScreen({
  context,
  onStartBasicRecording,
  onRecordingComplete
}: {
  context: EnhancedSpeakingContext;
  onStartBasicRecording: () => void;
  onRecordingComplete: (pauseRatio: number, storageKey: string, jobId: string | null) => void;
}) {
  return (
    <div className="fallback-screen">
      <div className="fallback-content">
        <h2>📝 Basic Recording Mode</h2>
        <p>Advanced features are temporarily unavailable, but you can still complete your practice session.</p>

        <div className="basic-recorder-area">
          {context.attemptId && (
            <EnhancedRecorder
              attemptId={context.attemptId}
              duration={120} // Extended duration for basic mode
              onComplete={onRecordingComplete}
            />
          )}

          <button
            className="record-button basic"
            onClick={onStartBasicRecording}
          >
            🎤 Start Basic Recording (2 minutes)
          </button>
        </div>
      </div>
    </div>
  );
}

function ErrorFallback({
  error,
  onRetry,
  onExit
}: {
  error: string;
  onRetry: () => void;
  onExit?: () => void;
}) {
  return (
    <div className="error-fallback">
      <div className="error-content">
        <h2>❌ Session Error</h2>
        <p>Unable to start the speaking practice session.</p>
        <div className="error-detail">{error}</div>

        <div className="error-actions">
          <button className="action-button primary" onClick={onRetry}>
            🔄 Try Again
          </button>
          {onExit && (
            <button className="action-button secondary" onClick={onExit}>
              ← Back to Home
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="loading-content">
        <div className="loading-spinner"></div>
        <h2>🎯 Initializing Your Session</h2>
        <p>Setting up advanced fluency analysis and coaching system...</p>
      </div>
    </div>
  );
}

function DebugPanel({ state, context }: { state: any; context: EnhancedSpeakingContext }) {
  return (
    <div className="debug-panel">
      <h4>Debug Panel</h4>
      <div className="debug-info">
        <div><strong>State:</strong> {JSON.stringify(state.value)}</div>
        <div><strong>Phase:</strong> {context.currentPhase}</div>
        <div><strong>Interventions:</strong> {context.coachingHistory.length}</div>
        <div><strong>Errors:</strong> {context.errors.length}</div>
        <div><strong>Fallback:</strong> {context.fallbackMode ? 'Yes' : 'No'}</div>
      </div>
    </div>
  );
}

// ===== UTILITY FUNCTIONS =====

function getPhaseDuration(phase: SpeakingPhase): number {
  const durations: Record<SpeakingPhase, number> = {
    warmup: 20,
    practice1: 60,
    practice2: 60,
    practice3: 90,
    assessment: 120
  };
  return durations[phase];
}

function getPhaseDisplayName(phase: string): string {
  const names: Record<string, string> = {
    warmup: 'Warmup',
    practice1: 'Practice 1',
    practice2: 'Practice 2',
    practice3: 'Practice 3',
    assessment: 'Assessment'
  };
  return names[phase] || phase;
}

function getPhaseIcon(phase: string): string {
  const icons: Record<string, string> = {
    warmup: '🏃‍♂️',
    practice1: '🎯',
    practice2: '📈',
    practice3: '🚀',
    assessment: '🎭'
  };
  return icons[phase] || '📝';
}

function getPhaseInstructions(phase: SpeakingPhase, _level?: CEFRLevel): string {
  const instructions: Record<SpeakingPhase, string> = {
    warmup: "Introduce yourself and talk about your day. This helps us understand your current speaking level.",
    practice1: "Describe your hometown or city. Focus on speaking naturally and don't worry about mistakes.",
    practice2: "Talk about your hobbies and interests. Try to speak continuously and use varied vocabulary.",
    practice3: "Discuss a topic you're passionate about. Challenge yourself to use complex sentences and ideas.",
    assessment: "Present your views on a topic of your choice. Demonstrate your best speaking abilities for final assessment."
  };
  return instructions[phase];
}

function getPhaseTips(phase: SpeakingPhase): string[] {
  const tips: Record<SpeakingPhase, string[]> = {
    warmup: [
      "Speak naturally - this is just to get warmed up",
      "Don't worry about perfection, focus on fluency",
      "Take your time to think before speaking"
    ],
    practice1: [
      "Use descriptive words and details",
      "If you pause, try to continue speaking",
      "Real-time coaching will help you improve"
    ],
    practice2: [
      "Try to speak without long pauses",
      "Use connecting words like 'and', 'but', 'because'",
      "Don't repeat the same words too often"
    ],
    practice3: [
      "Challenge yourself with complex ideas",
      "Use a variety of sentence structures",
      "Maintain good rhythm and flow"
    ],
    assessment: [
      "Show your best speaking ability",
      "Speak clearly and at a steady pace",
      "Use advanced vocabulary if comfortable"
    ]
  };
  return tips[phase] || [];
}

export default SpeakingFlowPractice;