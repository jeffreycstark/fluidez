import { useEffect, useState } from 'react';
import { useMachine } from '@xstate/react';
import { useNavigate } from 'react-router-dom';
import { adaptiveSpeakingMachine } from '../machines/adaptiveSpeakingMachine';
import { saveAttempt, logEvent } from '../lib/supabase';
import { realtimeManager, NLPMetrics } from '../lib/realtimeSubscriptionMinimal';
import { EnhancedRecorder } from './EnhancedRecorder';
import { SynonymNudge } from './SynonymNudge';

export function AdaptiveSpeakingFlow() {
  const [state, send] = useMachine(adaptiveSpeakingMachine);
  const navigate = useNavigate();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  // Initialize attempt and realtime subscription
  useEffect(() => {
    if (state.matches('intro') && !attemptId) {
      initializeSession();
    }
  }, [state.value]);

  // Subscribe to realtime metrics
  useEffect(() => {
    if (!attemptId) return;

    const unsubscribe = realtimeManager.subscribeToNLPMetrics(
      attemptId,
      (metrics: NLPMetrics) => {
        console.log('NLP Metrics received:', metrics);
        send({ type: 'NLP_METRICS_RECEIVED', metrics });

        // Check for specific triggers
        if (metrics.word_frequency?.['good'] >= 3) {
          send({
            type: 'TRIGGER_GOOD_SYNONYMS',
            payload: {
              reason: 'You used "good" multiple times',
              targetWord: 'good'
            }
          });
        }
      }
    );

    setRealtimeConnected(true);

    return () => {
      unsubscribe();
      setRealtimeConnected(false);
    };
  }, [attemptId, send]);

  const initializeSession = async () => {
    try {
      const attempt = {
        learner_id: 'user-' + Date.now(),
        started_at: new Date().toISOString(),
        meta: { flow: 'adaptive_speaking' }
      };

      const savedAttempt = await saveAttempt(attempt);
      if (savedAttempt.id) {
        setAttemptId(savedAttempt.id);
        send({ type: 'START', attemptId: savedAttempt.id });

        await logEvent({
          attempt_id: savedAttempt.id,
          t: 0,
          type: 'adaptive_flow_started',
          payload: { flow: 'adaptive_speaking' }
        });
      }
    } catch (error) {
      console.error('Failed to initialize session:', error);
    }
  };

  const handleRecordingComplete = async (
    pauseRatio: number,
    storageKey: string,
    _jobId: string | null
  ) => {
    // Simulate transcript for testing
    const testTranscript = "This is good. Very good. The weather is good today. Good good good.";

    send({
      type: 'RECORDING_COMPLETE',
      pauseRatio,
      storageKey,
      transcript: testTranscript
    });

    // Simulate NLP metrics for testing (remove in production)
    if (state.matches('initialRecording')) {
      setTimeout(() => {
        const mockMetrics: NLPMetrics = {
          ttr: 0.3, // Low TTR
          repeated_words: ['good'],
          word_frequency: {
            'good': 5,
            'is': 2,
            'the': 1,
            'weather': 1,
            'today': 1,
            'very': 1,
            'this': 1
          },
          vocabulary_diversity: 0.3,
          pause_ratio: pauseRatio,
          wpm: 120
        };

        send({ type: 'NLP_METRICS_RECEIVED', metrics: mockMetrics });
      }, 1000);
    }
  };

  const renderContent = () => {
    const currentState = state.value;
    const context = state.context;

    switch (currentState) {
      case 'idle':
        return (
          <div style={{ textAlign: 'center' }}>
            <h2>Adaptive Speaking Practice</h2>
            <p>This intelligent system adapts to your speaking patterns!</p>
            <button
              onClick={() => initializeSession()}
              style={buttonStyle}
            >
              Start Adaptive Flow
            </button>
          </div>
        );

      case 'intro':
        return (
          <div style={{ textAlign: 'center' }}>
            <h2>Welcome to Adaptive Speaking</h2>
            <p>I'll analyze your speech and provide personalized exercises.</p>
            <p>First, let's hear you speak for 20 seconds about any topic.</p>
            <button
              onClick={() => send({ type: 'BEGIN_RECORDING' })}
              style={buttonStyle}
            >
              Begin Assessment
            </button>
          </div>
        );

      case 'initialRecording':
        return (
          <div>
            <h2>Initial Assessment</h2>
            <p>Speak naturally about any topic. Try saying "good" multiple times to test the adaptive system!</p>
            {attemptId && (
              <EnhancedRecorder
                attemptId={attemptId}
                itemId="initial_assessment"
                duration={20}
                onComplete={handleRecordingComplete}
              />
            )}
            <div style={testHintStyle}>
              <strong>Test Hint:</strong> Say "good good good" or use "good" 3+ times to trigger the synonym nudge!
            </div>
          </div>
        );

      case 'processingMetrics':
        return (
          <div style={{ textAlign: 'center' }}>
            <h2>Analyzing Your Speech...</h2>
            <div style={spinnerStyle}>⏳</div>
            <p>Processing speech patterns and vocabulary...</p>
            <p style={{ fontSize: '0.9rem', color: '#666' }}>
              Realtime: {realtimeConnected ? '🟢 Connected' : '🔴 Disconnected'}
            </p>
          </div>
        );

      case 'synonymNudge':
        return (
          <div>
            {attemptId && (
              <SynonymNudge
                targetWord="good"
                suggestions={['excellent', 'great', 'wonderful', 'fantastic', 'superb', 'outstanding']}
                message={`You used "good" ${context.nlpMetrics?.word_frequency?.['good'] || 3} times. Let's expand your vocabulary!`}
                attemptId={attemptId}
                onComplete={() => send({ type: 'COMPLETE_ADAPTIVE_ITEM' })}
                onSkip={() => send({ type: 'SKIP_ADAPTIVE_ITEM' })}
              />
            )}
          </div>
        );

      case 'adaptiveItem': {
        const currentItem = context.adaptiveItems[context.currentItemIndex];
        if (!currentItem) {
          return <div>Loading adaptive content...</div>;
        }

        return (
          <div style={adaptiveItemStyle}>
            <h2>{currentItem.content.title || 'Adaptive Exercise'}</h2>
            <p>{currentItem.reason}</p>
            <div style={{ marginTop: '1rem' }}>
              {currentItem.content.message}
            </div>
            <button
              onClick={() => send({ type: 'COMPLETE_ADAPTIVE_ITEM' })}
              style={buttonStyle}
            >
              Continue
            </button>
          </div>
        );
      }

      case 'mainPractice':
        return (
          <div>
            <h2>Main Practice</h2>
            <p>Great! Now try speaking again using more varied vocabulary.</p>
            {attemptId && (
              <EnhancedRecorder
                attemptId={attemptId}
                itemId="main_practice"
                duration={30}
                onComplete={handleRecordingComplete}
              />
            )}
          </div>
        );

      case 'summary':
        return (
          <div style={summaryStyle}>
            <h2>🎯 Adaptive Practice Complete!</h2>

            <div style={metricsStyle}>
              <h3>Your Progress</h3>
              {context.nlpMetrics && (
                <>
                  <p>Vocabulary Diversity (TTR): {(context.nlpMetrics.ttr * 100).toFixed(1)}%</p>
                  <p>Words Per Minute: {context.nlpMetrics.wpm}</p>
                  <p>Pause Ratio: {((context.nlpMetrics.pause_ratio || 0) * 100).toFixed(1)}%</p>
                </>
              )}

              <h3>Adaptive Interventions</h3>
              {context.triggeredRules.length > 0 ? (
                <ul>
                  {context.triggeredRules.map(rule => (
                    <li key={rule}>{rule.replace(/_/g, ' ')}</li>
                  ))}
                </ul>
              ) : (
                <p>No interventions needed - great job!</p>
              )}

              <h3>Recordings</h3>
              <ul>
                {context.recordings.map((rec, idx) => (
                  <li key={idx}>
                    {rec.stage}: Pause ratio {((rec.pauseRatio || 0) * 100).toFixed(1)}%
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => {
                send({ type: 'FINISH' });
                if (attemptId) {
                  navigate(`/results/${attemptId}`);
                }
              }}
              style={buttonStyle}
            >
              View Detailed Results
            </button>
          </div>
        );

      case 'done':
        return (
          <div style={{ textAlign: 'center' }}>
            <h2>Thank You!</h2>
            <p>Your adaptive practice session is complete.</p>
            <button
              onClick={() => window.location.reload()}
              style={buttonStyle}
            >
              Start New Session
            </button>
          </div>
        );

      default:
        return <div>Loading...</div>;
    }
  };

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <h1>Adaptive Speaking Flow</h1>
        <div style={stateIndicatorStyle}>
          State: <strong>{String(state.value)}</strong>
          {state.context.nlpMetrics && (
            <span> | TTR: {(state.context.nlpMetrics.ttr * 100).toFixed(1)}%</span>
          )}
        </div>
      </div>

      <div style={contentStyle}>
        {renderContent()}
      </div>

      {/* Debug panel */}
      <div style={debugStyle}>
        <strong>Debug Info:</strong>
        <pre>{JSON.stringify({
          state: state.value,
          attemptId,
          realtime: realtimeConnected,
          metrics: state.context.nlpMetrics ? {
            ttr: state.context.nlpMetrics.ttr,
            good_count: state.context.nlpMetrics.word_frequency?.['good']
          } : null
        }, null, 2)}</pre>
      </div>
    </div>
  );
}

// Styles
const containerStyle: React.CSSProperties = {
  maxWidth: '900px',
  margin: '0 auto',
  padding: '2rem'
};

const headerStyle: React.CSSProperties = {
  marginBottom: '2rem',
  textAlign: 'center'
};

const stateIndicatorStyle: React.CSSProperties = {
  padding: '0.5rem 1rem',
  backgroundColor: '#f0f0f0',
  borderRadius: '6px',
  fontSize: '0.9rem',
  marginTop: '1rem'
};

const contentStyle: React.CSSProperties = {
  minHeight: '400px',
  padding: '2rem',
  backgroundColor: 'white',
  borderRadius: '12px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
};

const buttonStyle: React.CSSProperties = {
  padding: '0.75rem 2rem',
  fontSize: '1.1rem',
  backgroundColor: '#4CAF50',
  color: 'white',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer',
  marginTop: '1rem'
};

const spinnerStyle: React.CSSProperties = {
  fontSize: '3rem',
  animation: 'spin 2s linear infinite'
};

const testHintStyle: React.CSSProperties = {
  marginTop: '1rem',
  padding: '1rem',
  backgroundColor: '#E3F2FD',
  borderRadius: '8px',
  border: '1px solid #2196F3'
};

const adaptiveItemStyle: React.CSSProperties = {
  padding: '2rem',
  backgroundColor: '#F3E5F5',
  borderRadius: '12px',
  textAlign: 'center'
};

const summaryStyle: React.CSSProperties = {
  textAlign: 'center'
};

const metricsStyle: React.CSSProperties = {
  margin: '2rem 0',
  padding: '1.5rem',
  backgroundColor: '#f8f9fa',
  borderRadius: '8px',
  textAlign: 'left'
};

const debugStyle: React.CSSProperties = {
  marginTop: '2rem',
  padding: '1rem',
  backgroundColor: '#f0f0f0',
  borderRadius: '8px',
  fontSize: '0.8rem',
  fontFamily: 'monospace'
};