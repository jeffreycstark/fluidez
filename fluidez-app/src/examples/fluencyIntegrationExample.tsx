/**
 * Comprehensive example showing fluency analysis integration
 *
 * Demonstrates how to integrate the advanced fluency analysis engine with:
 * - Existing AdaptiveSpeakingFlow component
 * - XState machines with fluency-aware states
 * - Real-time coaching and interventions
 * - CEFR-aligned progress tracking
 */

import React, { useState, useEffect } from 'react';
import { useMachine } from '@xstate/react';
import { createMachine, assign } from 'xstate';

import { FluencyEnhancedRecorder } from '../components/FluencyEnhancedRecorder';
import { FluencyMetrics, RealTimeFluencyState } from '../lib/fluencyAnalysis';
import {
  fluencyIntegration,
  EnhancedNLPMetrics,
  generateFluencyCoachingItems
} from '../lib/fluencyIntegration';
import { CEFRLevel } from '../lib/cefrEngine';
import { logEvent } from '../lib/supabase';

// Enhanced adaptive machine with fluency integration
const createFluencyAwareMachine = (initialContext: any) => createMachine({
  id: 'fluencyAdaptiveSpeaking',
  initial: 'idle',
  context: {
    attemptId: null,
    targetLevel: 'B1' as CEFRLevel,
    fluencyMetrics: null,
    realTimeFluency: null,
    coachingActive: false,
    interventionHistory: [],
    ...initialContext
  },
  states: {
    idle: {
      on: {
        START_RECORDING: 'recording'
      }
    },

    recording: {
      entry: 'initializeRecording',
      on: {
        REAL_TIME_FLUENCY_UPDATE: {
          actions: 'updateRealTimeFluency'
        },
        REAL_TIME_INTERVENTION: {
          actions: 'handleRealTimeIntervention'
        },
        RECORDING_COMPLETE: 'processingAudio'
      }
    },

    processingAudio: {
      entry: 'startAudioProcessing',
      on: {
        FLUENCY_ANALYSIS_COMPLETE: {
          target: 'evaluatingFluencyRules',
          actions: 'processFluencyMetrics'
        },
        PROCESSING_ERROR: 'error'
      }
    },

    evaluatingFluencyRules: {
      entry: 'evaluateAdaptiveRules',
      always: [
        // Critical fluency issues require intensive intervention
        {
          target: 'fluencyIntervention',
          cond: 'needsFluencyIntervention'
        },
        // Rhythm issues detected
        {
          target: 'rhythmCoaching',
          cond: 'needsRhythmCoaching'
        },
        // Pause pattern issues
        {
          target: 'pauseCoaching',
          cond: 'needsPauseCoaching'
        },
        // Good fluency - continue with adaptive content
        {
          target: 'adaptiveContent',
          cond: 'fluencyIsAdequate'
        },
        // Default - general practice
        {
          target: 'mainPractice'
        }
      ]
    },

    fluencyIntervention: {
      entry: 'setupFluencyIntervention',
      on: {
        INTERVENTION_COMPLETE: 'mainPractice',
        SKIP_INTERVENTION: 'mainPractice'
      }
    },

    rhythmCoaching: {
      entry: 'setupRhythmCoaching',
      on: {
        RHYTHM_PRACTICE_COMPLETE: 'mainPractice',
        SKIP_COACHING: 'mainPractice'
      }
    },

    pauseCoaching: {
      entry: 'setupPauseCoaching',
      on: {
        PAUSE_PRACTICE_COMPLETE: 'mainPractice',
        SKIP_COACHING: 'mainPractice'
      }
    },

    adaptiveContent: {
      entry: 'generateAdaptiveContent',
      on: {
        CONTENT_COMPLETE: 'summary'
      }
    },

    mainPractice: {
      on: {
        PRACTICE_COMPLETE: 'summary'
      }
    },

    summary: {
      entry: 'generateFluencySummary',
      type: 'final'
    },

    error: {
      on: {
        RETRY: 'idle'
      }
    }
  }
}, {
  actions: {
    initializeRecording: assign({
      coachingActive: false,
      interventionHistory: []
    }),

    updateRealTimeFluency: assign({
      realTimeFluency: (_, event) => event.realTimeState
    }),

    handleRealTimeIntervention: assign((context, event) => ({
      interventionHistory: [
        ...context.interventionHistory,
        {
          type: 'real_time',
          message: event.message,
          timestamp: new Date().toISOString()
        }
      ]
    })),

    processFluencyMetrics: assign({
      fluencyMetrics: (_, event) => event.fluencyMetrics,
      enhancedNLPMetrics: (context, event) =>
        fluencyIntegration.metrics(event.fluencyMetrics, context.nlpMetrics)
    }),

    evaluateAdaptiveRules: assign((context) => {
      const triggeredRules = fluencyIntegration.rules
        .filter(rule => rule.condition(context.enhancedNLPMetrics, context))
        .sort((a, b) => b.priority - a.priority);

      return {
        triggeredRules,
        primaryRule: triggeredRules[0] || null
      };
    }),

    setupFluencyIntervention: assign((context) => ({
      coachingActive: true,
      coachingItems: generateFluencyCoachingItems(
        context.fluencyMetrics,
        context.targetLevel
      ).filter(item =>
        item.type === 'fluency_practice' &&
        item.content.title.includes('Intensive')
      )
    })),

    setupRhythmCoaching: assign((context) => ({
      coachingActive: true,
      coachingItems: generateFluencyCoachingItems(
        context.fluencyMetrics,
        context.targetLevel
      ).filter(item =>
        item.content.title.includes('Rhythm')
      )
    })),

    setupPauseCoaching: assign((context) => ({
      coachingActive: true,
      coachingItems: generateFluencyCoachingItems(
        context.fluencyMetrics,
        context.targetLevel
      ).filter(item =>
        item.content.title.includes('Pause')
      )
    })),

    generateAdaptiveContent: assign((context) => ({
      adaptiveContent: {
        type: 'personalized_practice',
        level: context.fluencyMetrics?.predicted_cefr_level,
        focus_areas: context.fluencyMetrics?.improvement_areas || [],
        exercises: generatePersonalizedExercises(context.fluencyMetrics, context.targetLevel)
      }
    })),

    generateFluencySummary: assign((context) => ({
      summary: {
        fluency_progress: calculateFluencyProgress(context.fluencyMetrics, context.targetLevel),
        key_achievements: identifyAchievements(context.fluencyMetrics),
        areas_for_improvement: context.fluencyMetrics?.improvement_areas || [],
        next_session_focus: generateNextSessionFocus(context.fluencyMetrics),
        intervention_effectiveness: calculateInterventionEffectiveness(context.interventionHistory)
      }
    }))
  },

  guards: {
    needsFluencyIntervention: (context) =>
      context.fluencyMetrics?.overall_fluency_score < 0.3 ||
      context.fluencyMetrics?.fluency_level === 'struggling',

    needsRhythmCoaching: (context) =>
      context.fluencyMetrics?.rhythm_analysis.consistency < 0.4,

    needsPauseCoaching: (context) =>
      context.fluencyMetrics?.pause_ratio > 0.6 ||
      context.fluencyMetrics?.pause_frequency_per_minute > 25,

    fluencyIsAdequate: (context) =>
      context.fluencyMetrics?.overall_fluency_score >= 0.6,
  }
});

/**
 * Main component demonstrating fluency-aware adaptive speaking
 */
export default function FluencyIntegrationExample() {
  const [attemptId] = useState(`attempt_${Date.now()}`);
  const [targetLevel, setTargetLevel] = useState<CEFRLevel>('B1');

  const [state, send] = useMachine(createFluencyAwareMachine({
    attemptId,
    targetLevel
  }));

  const [realTimeFeedback, setRealTimeFeedback] = useState<string>('');
  const [showAdvancedMetrics, setShowAdvancedMetrics] = useState(false);

  // Handle recording completion with fluency analysis
  const handleRecordingComplete = async (
    pauseRatio: number,
    storageKey: string,
    jobId: string | null,
    fluencyMetrics: FluencyMetrics
  ) => {
    console.log('Recording complete with fluency analysis:', {
      pauseRatio,
      storageKey,
      jobId,
      fluencyMetrics
    });

    // Log comprehensive fluency event
    await logEvent({
      attempt_id: attemptId,
      t: Date.now(),
      type: 'fluency_analysis_complete',
      payload: {
        fluency_metrics: fluencyMetrics,
        storage_key: storageKey,
        job_id: jobId,
        target_level: targetLevel,
        analysis_timestamp: new Date().toISOString()
      }
    });

    // Send to state machine
    send({
      type: 'FLUENCY_ANALYSIS_COMPLETE',
      fluencyMetrics
    });
  };

  // Handle real-time fluency updates
  const handleRealTimeFluency = (realTimeState: RealTimeFluencyState) => {
    send({
      type: 'REAL_TIME_FLUENCY_UPDATE',
      realTimeState
    });

    // Update UI feedback
    if (realTimeState.should_intervene) {
      setRealTimeFeedback(realTimeState.intervention_reason || '');
    } else {
      setRealTimeFeedback('');
    }
  };

  // Handle real-time intervention triggers
  const handleInterventionTrigger = (message: string, type: string) => {
    send({
      type: 'REAL_TIME_INTERVENTION',
      message,
      interventionType: type
    });

    setRealTimeFeedback(message);

    // Auto-clear after 4 seconds
    setTimeout(() => setRealTimeFeedback(''), 4000);
  };

  const renderCurrentState = () => {
    switch (state.value) {
      case 'idle':
        return (
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <h2>Fluency-Enhanced Speaking Practice</h2>
            <p>Advanced pause analysis with CEFR-aligned coaching</p>

            <div style={{ margin: '1rem 0' }}>
              <label>Target CEFR Level: </label>
              <select
                value={targetLevel}
                onChange={(e) => setTargetLevel(e.target.value as CEFRLevel)}
                style={{ padding: '0.5rem', marginLeft: '0.5rem' }}
              >
                <option value="A1">A1 - Beginner</option>
                <option value="A2">A2 - Elementary</option>
                <option value="B1">B1 - Intermediate</option>
                <option value="B2">B2 - Upper Intermediate</option>
                <option value="C1">C1 - Advanced</option>
                <option value="C2">C2 - Proficiency</option>
              </select>
            </div>

            <button
              onClick={() => send('START_RECORDING')}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.2rem',
                backgroundColor: '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              Start Fluency Practice
            </button>
          </div>
        );

      case 'recording':
        return (
          <div>
            <h3>Recording in Progress</h3>

            {realTimeFeedback && (
              <div style={{
                backgroundColor: '#fff3cd',
                border: '1px solid #ffeaa7',
                borderRadius: '4px',
                padding: '1rem',
                marginBottom: '1rem',
                color: '#856404'
              }}>
                <strong>💡 Real-time Tip:</strong> {realTimeFeedback}
              </div>
            )}

            <FluencyEnhancedRecorder
              attemptId={attemptId}
              targetLevel={targetLevel}
              duration={30}
              onComplete={handleRecordingComplete}
              onRealTimeFluency={handleRealTimeFluency}
              onInterventionTrigger={handleInterventionTrigger}
              enableRealTimeCoaching={true}
            />

            <button
              onClick={() => send({ type: 'RECORDING_COMPLETE' })}
              style={{ marginTop: '1rem' }}
            >
              Complete Recording
            </button>
          </div>
        );

      case 'processingAudio':
        return (
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <div>🔄 Processing audio with advanced fluency analysis...</div>
            <div style={{ marginTop: '1rem', fontSize: '0.9rem', color: '#666' }}>
              Analyzing pause patterns, speech rhythm, and disfluencies
            </div>
          </div>
        );

      case 'fluencyIntervention':
        return renderFluencyIntervention();

      case 'rhythmCoaching':
        return renderRhythmCoaching();

      case 'pauseCoaching':
        return renderPauseCoaching();

      case 'adaptiveContent':
        return renderAdaptiveContent();

      case 'summary':
        return renderFluencySummary();

      default:
        return (
          <div style={{ padding: '2rem' }}>
            <h3>Practice Session</h3>
            <p>Continue with speaking practice...</p>
            <button onClick={() => send('PRACTICE_COMPLETE')}>
              Complete Session
            </button>
          </div>
        );
    }
  };

  const renderFluencyIntervention = () => (
    <div style={{ padding: '2rem', backgroundColor: '#f8f9fa', borderRadius: '8px' }}>
      <h3>🎯 Intensive Fluency Training</h3>
      <p>Your fluency analysis indicates you would benefit from focused fluency practice.</p>

      {state.context.coachingItems?.map((item: any, index: number) => (
        <div key={index} style={{
          border: '1px solid #dee2e6',
          borderRadius: '4px',
          padding: '1rem',
          marginBottom: '1rem',
          backgroundColor: 'white'
        }}>
          <h4>{item.content.title}</h4>
          <p>{item.content.message}</p>

          <div style={{ marginTop: '1rem' }}>
            <strong>Recommended Exercises:</strong>
            <ul>
              {item.content.exercises?.map((exercise: any, i: number) => (
                <li key={i} style={{ marginBottom: '0.5rem' }}>
                  <strong>{exercise.type}:</strong> {exercise.instruction}
                  {exercise.target && (
                    <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.25rem' }}>
                      Target: {exercise.target}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}

      <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
        <button
          onClick={() => send('INTERVENTION_COMPLETE')}
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Complete Training
        </button>
        <button
          onClick={() => send('SKIP_INTERVENTION')}
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: '#6c757d',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Skip for Now
        </button>
      </div>
    </div>
  );

  const renderRhythmCoaching = () => (
    <div style={{ padding: '2rem', backgroundColor: '#e7f3ff', borderRadius: '8px' }}>
      <h3>🎵 Speech Rhythm Training</h3>
      <p>Let's work on developing a more natural speech rhythm.</p>

      <div style={{ marginBottom: '1rem' }}>
        <strong>Current rhythm consistency:</strong> {' '}
        {((state.context.fluencyMetrics?.rhythm_analysis?.consistency || 0) * 100).toFixed(0)}%
      </div>

      {/* Rhythm coaching content would go here */}

      <button onClick={() => send('RHYTHM_PRACTICE_COMPLETE')}>
        Complete Rhythm Practice
      </button>
    </div>
  );

  const renderPauseCoaching = () => (
    <div style={{ padding: '2rem', backgroundColor: '#f0f8f0', borderRadius: '8px' }}>
      <h3>⏸️ Pause Pattern Training</h3>
      <p>Let's reduce unnecessary pauses and improve speech flow.</p>

      <div style={{ marginBottom: '1rem' }}>
        <strong>Current pause ratio:</strong> {' '}
        {((state.context.fluencyMetrics?.pause_ratio || 0) * 100).toFixed(1)}%
        <br />
        <strong>Pause frequency:</strong> {' '}
        {(state.context.fluencyMetrics?.pause_frequency_per_minute || 0).toFixed(1)} per minute
      </div>

      {/* Pause coaching content would go here */}

      <button onClick={() => send('PAUSE_PRACTICE_COMPLETE')}>
        Complete Pause Training
      </button>
    </div>
  );

  const renderAdaptiveContent = () => (
    <div style={{ padding: '2rem' }}>
      <h3>🎯 Personalized Practice</h3>
      <p>Based on your fluency analysis, here's your personalized practice session:</p>

      {state.context.adaptiveContent && (
        <div style={{
          backgroundColor: '#f8f9fa',
          padding: '1rem',
          borderRadius: '4px',
          marginBottom: '1rem'
        }}>
          <div><strong>Predicted Level:</strong> {state.context.adaptiveContent.level}</div>
          <div><strong>Focus Areas:</strong> {state.context.adaptiveContent.focus_areas?.join(', ')}</div>
        </div>
      )}

      <button onClick={() => send('CONTENT_COMPLETE')}>
        Complete Adaptive Practice
      </button>
    </div>
  );

  const renderFluencySummary = () => (
    <div style={{ padding: '2rem' }}>
      <h3>📊 Fluency Analysis Summary</h3>

      {state.context.fluencyMetrics && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
          <div style={{ border: '1px solid #dee2e6', borderRadius: '4px', padding: '1rem' }}>
            <h4>Overall Assessment</h4>
            <div><strong>CEFR Level:</strong> {state.context.fluencyMetrics.predicted_cefr_level}</div>
            <div><strong>Fluency Score:</strong> {(state.context.fluencyMetrics.overall_fluency_score * 100).toFixed(0)}%</div>
            <div><strong>Fluency Level:</strong> {state.context.fluencyMetrics.fluency_level}</div>
          </div>

          <div style={{ border: '1px solid #dee2e6', borderRadius: '4px', padding: '1rem' }}>
            <h4>Speech Metrics</h4>
            <div><strong>WPM:</strong> {Math.round(state.context.fluencyMetrics.words_per_minute)}</div>
            <div><strong>Pause Ratio:</strong> {(state.context.fluencyMetrics.pause_ratio * 100).toFixed(1)}%</div>
            <div><strong>Flow Score:</strong> {(state.context.fluencyMetrics.flow_score * 100).toFixed(0)}%</div>
          </div>

          <div style={{ border: '1px solid #dee2e6', borderRadius: '4px', padding: '1rem' }}>
            <h4>Next Steps</h4>
            {state.context.fluencyMetrics.improvement_areas?.map((area: string, i: number) => (
              <div key={i}>• {area.replace('_', ' ').toUpperCase()}</div>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
        <button
          onClick={() => setShowAdvancedMetrics(!showAdvancedMetrics)}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          {showAdvancedMetrics ? 'Hide' : 'Show'} Advanced Metrics
        </button>

        <button
          onClick={() => send('RETRY')}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Practice Again
        </button>
      </div>

      {showAdvancedMetrics && state.context.fluencyMetrics && (
        <div style={{
          marginTop: '1rem',
          backgroundColor: '#f8f9fa',
          padding: '1rem',
          borderRadius: '4px',
          fontSize: '0.9rem'
        }}>
          <h4>Detailed Analysis</h4>
          <pre style={{ whiteSpace: 'pre-wrap', overflow: 'auto' }}>
            {JSON.stringify(state.context.fluencyMetrics, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
      <div style={{
        backgroundColor: '#e9ecef',
        padding: '1rem',
        borderRadius: '4px',
        marginBottom: '1rem',
        fontSize: '0.9rem'
      }}>
        <strong>Current State:</strong> {String(state.value)} |
        <strong> Target Level:</strong> {targetLevel}
        {state.context.realTimeFluency && (
          <span> | <strong>Real-time WPM:</strong> {Math.round(state.context.realTimeFluency.current_wpm)}</span>
        )}
      </div>

      {renderCurrentState()}
    </div>
  );
}

// Helper functions for adaptive content generation
function generatePersonalizedExercises(fluencyMetrics: FluencyMetrics | null, targetLevel: CEFRLevel) {
  if (!fluencyMetrics) return [];

  const exercises = [];

  if (fluencyMetrics.pause_ratio > 0.5) {
    exercises.push({
      type: 'continuous_speech',
      focus: 'pause_reduction',
      difficulty: targetLevel
    });
  }

  if (fluencyMetrics.rhythm_analysis.consistency < 0.5) {
    exercises.push({
      type: 'rhythm_practice',
      focus: 'timing_consistency',
      difficulty: targetLevel
    });
  }

  if (fluencyMetrics.words_per_minute < 100) {
    exercises.push({
      type: 'speed_building',
      focus: 'articulation_rate',
      difficulty: targetLevel
    });
  }

  return exercises;
}

function calculateFluencyProgress(fluencyMetrics: FluencyMetrics | null, targetLevel: CEFRLevel) {
  if (!fluencyMetrics) return null;

  return {
    current_score: fluencyMetrics.overall_fluency_score,
    target_score: 0.7, // Target for the level
    progress_percentage: (fluencyMetrics.overall_fluency_score / 0.7) * 100,
    areas_improved: fluencyMetrics.improvement_areas?.length === 0 ? ['baseline'] : []
  };
}

function identifyAchievements(fluencyMetrics: FluencyMetrics | null) {
  if (!fluencyMetrics) return [];

  const achievements = [];

  if (fluencyMetrics.words_per_minute >= 120) {
    achievements.push('Good speaking speed achieved');
  }

  if (fluencyMetrics.pause_ratio <= 0.3) {
    achievements.push('Excellent pause control');
  }

  if (fluencyMetrics.rhythm_analysis.consistency >= 0.7) {
    achievements.push('Natural speech rhythm');
  }

  return achievements;
}

function generateNextSessionFocus(fluencyMetrics: FluencyMetrics | null) {
  if (!fluencyMetrics) return [];

  return fluencyMetrics.improvement_areas?.slice(0, 2) || ['general_practice'];
}

function calculateInterventionEffectiveness(interventionHistory: any[]) {
  return {
    total_interventions: interventionHistory.length,
    real_time_interventions: interventionHistory.filter(i => i.type === 'real_time').length,
    effectiveness_score: interventionHistory.length > 0 ? 0.8 : 0 // Placeholder
  };
}