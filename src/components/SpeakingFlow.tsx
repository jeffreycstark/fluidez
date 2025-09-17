import { useState, useEffect } from 'react';
import { useMachine } from '@xstate/react';
import { speakingFlowMachine } from '../machines/speakingFlowMachine';
import { saveAttempt, logEvent } from '../lib/supabase';
import { Recorder } from './Recorder';

export function SpeakingFlow() {
  const [state, send] = useMachine(speakingFlowMachine);
  const [attemptId, setAttemptId] = useState<string | null>(null);

  // Initialize attempt when flow starts
  useEffect(() => {
    if (state.matches('intro') && !attemptId) {
      initializeAttempt();
    }
  }, [state.value]);

  const initializeAttempt = async () => {
    try {
      const attempt = {
        learner_id: 'user-' + Date.now(),
        started_at: new Date().toISOString(),
        meta: { flow: 'speaking' }
      };

      const savedAttempt = await saveAttempt(attempt);
      if (savedAttempt.id) {
        setAttemptId(savedAttempt.id);

        await logEvent({
          attempt_id: savedAttempt.id,
          t: 0,
          type: 'flow_started',
          payload: { flow: 'speaking' }
        });
      }
    } catch (error) {
      console.error('Failed to initialize attempt:', error);
    }
  };

  const handleRecordingComplete = (pauseRatio: number, storageKey: string) => {
    send({
      type: 'RECORDING_COMPLETE',
      pauseRatio,
      storageKey
    });
  };

  const renderStateContent = () => {
    const currentState = state.value;
    const context = state.context;

    switch (currentState) {
      case 'idle':
        return (
          <div>
            <h2>Welcome to Speaking Practice</h2>
            <p>This adaptive flow will help you improve your speaking fluency.</p>
            <button
              onClick={() => send({ type: 'START' })}
              style={buttonStyle}
            >
              Start Practice
            </button>
          </div>
        );

      case 'intro':
        return (
          <div>
            <h2>Speaking Assessment</h2>
            <p>We'll start with a 20-second recording to assess your speaking pattern.</p>
            <p>Based on your pause ratio, we'll customize your practice path.</p>
            <button
              onClick={() => send({ type: 'BEGIN_RECORDING' })}
              style={buttonStyle}
            >
              Begin Assessment
            </button>
          </div>
        );

      case 'spk20':
        return (
          <div>
            <h2>Initial Assessment (20 seconds)</h2>
            <p>Speak naturally about any topic for 20 seconds.</p>
            {attemptId && (
              <Recorder
                attemptId={attemptId}
                itemId="assessment_20s"
                onComplete={handleRecordingComplete}
              />
            )}
          </div>
        );

      case 'pauseCoach1':
        return (
          <div style={coachingStyle}>
            <h2>🎯 Pause Coaching - Step 1</h2>
            <p>Your pause ratio was <strong>{((context.pauseRatio ?? 0) * 100).toFixed(1)}%</strong></p>
            <p>Let's work on reducing pauses with some exercises.</p>

            <div style={exerciseStyle}>
              <h3>Exercise: Continuous Counting</h3>
              <p>Count from 1 to 20 slowly and steadily without pausing.</p>
              <p>Focus on maintaining a consistent rhythm.</p>
            </div>

            <button
              onClick={() => send({ type: 'CONTINUE' })}
              style={buttonStyle}
            >
              Continue to Step 2
            </button>
            <button
              onClick={() => send({ type: 'SKIP' })}
              style={{...buttonStyle, marginLeft: '1rem', backgroundColor: '#666'}}
            >
              Skip Coaching
            </button>
          </div>
        );

      case 'pauseCoach2':
        return (
          <div style={coachingStyle}>
            <h2>🎯 Pause Coaching - Step 2</h2>
            <div style={exerciseStyle}>
              <h3>Exercise: Simple Sentences</h3>
              <p>Read these sentences aloud without pausing:</p>
              <ul>
                <li>"The quick brown fox jumps over the lazy dog"</li>
                <li>"Practice makes perfect when you focus on fluency"</li>
                <li>"Speaking smoothly comes with regular practice sessions"</li>
              </ul>
            </div>

            <button
              onClick={() => send({ type: 'CONTINUE' })}
              style={buttonStyle}
            >
              Continue to Step 3
            </button>
            <button
              onClick={() => send({ type: 'SKIP' })}
              style={{...buttonStyle, marginLeft: '1rem', backgroundColor: '#666'}}
            >
              Skip to Main Practice
            </button>
          </div>
        );

      case 'pauseCoach3':
        return (
          <div style={coachingStyle}>
            <h2>🎯 Pause Coaching - Final Step</h2>
            <p>Now let's record again to see your improvement!</p>
            <p>Try to speak for 20 seconds with fewer pauses.</p>

            {attemptId && (
              <Recorder
                attemptId={attemptId}
                itemId="pause_coach_final"
                onComplete={handleRecordingComplete}
              />
            )}
          </div>
        );

      case 'spk60_1':
      case 'spk60_2':
      case 'spk60_3':
        const stageNumber = currentState.slice(-1);
        return (
          <div>
            <h2>Main Practice - Round {stageNumber}/3</h2>
            <p style={context.pauseRatio && context.pauseRatio > 0.35 ? successStyle : undefined}>
              {context.pauseRatio && context.pauseRatio > 0.35
                ? '✅ Great job completing the pause coaching!'
                : '🎉 Excellent! Your pause ratio is already good.'}
            </p>
            <p>Now speak for 60 seconds on any topic.</p>

            {attemptId && (
              <Recorder
                attemptId={attemptId}
                itemId={`speaking_60s_${stageNumber}`}
                onComplete={handleRecordingComplete}
              />
            )}

            <button
              onClick={() => send({ type: 'RETRY' })}
              style={{...buttonStyle, marginTop: '1rem', backgroundColor: '#ff9800'}}
            >
              Retry This Round
            </button>
          </div>
        );

      case 'summary':
        return (
          <div>
            <h2>🏆 Practice Complete!</h2>

            <div style={summaryStyle}>
              <h3>Your Progress</h3>
              <p>Initial pause ratio: <strong>{((context.pauseRatio ?? 0) * 100).toFixed(1)}%</strong></p>
              <p>Path taken: <strong>{context.pauseRatio && context.pauseRatio > 0.35 ? 'Pause Coaching → ' : ''}Main Practice</strong></p>

              <h3>All Recordings ({context.recordings.length})</h3>
              <ul style={{ textAlign: 'left' }}>
                {context.recordings.map((rec, idx) => (
                  <li key={idx}>
                    {rec.stage}: Pause ratio {(rec.pauseRatio * 100).toFixed(1)}%
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => send({ type: 'FINISH' })}
              style={buttonStyle}
            >
              Finish
            </button>
          </div>
        );

      case 'done':
        return (
          <div>
            <h2>Thank You!</h2>
            <p>Your practice session is complete.</p>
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
          State: <strong>{state.value}</strong>
          {state.context.pauseRatio !== undefined && (
            <span> | Pause Ratio: {(state.context.pauseRatio * 100).toFixed(1)}%</span>
          )}
        </div>
      </div>

      <div style={contentStyle}>
        {renderStateContent()}
      </div>

      {/* Visual flow indicator */}
      <div style={flowIndicatorStyle}>
        <div style={flowPathStyle}>
          {['idle', 'intro', 'spk20', 'branch'].map((s, i) => (
            <span key={s} style={{
              ...flowNodeStyle,
              backgroundColor: state.matches(s) ? '#4CAF50' :
                             state.context.recordings.length > i ? '#2196F3' : '#ddd'
            }}>
              {s}
            </span>
          ))}

          {state.context.pauseRatio !== undefined && (
            <>
              <span style={branchIndicatorStyle}>
                {state.context.pauseRatio > 0.35 ? '↗️ Pause Coach' : '→ Main Practice'}
              </span>

              {state.context.pauseRatio > 0.35 && (
                <>
                  {['pauseCoach1', 'pauseCoach2', 'pauseCoach3'].map(s => (
                    <span key={s} style={{
                      ...flowNodeStyle,
                      backgroundColor: state.matches(s) ? '#ff9800' :
                                     state.context.recordings.find(r => r.stage === 'pauseCoach3') ? '#2196F3' : '#ddd'
                    }}>
                      {s.replace('pauseCoach', 'PC')}
                    </span>
                  ))}
                </>
              )}
            </>
          )}

          {['spk60_1', 'spk60_2', 'spk60_3', 'summary', 'done'].map(s => (
            <span key={s} style={{
              ...flowNodeStyle,
              backgroundColor: state.matches(s) ? '#4CAF50' :
                             state.context.recordings.find(r => r.stage.includes(s.split('_')[0])) ? '#2196F3' : '#ddd'
            }}>
              {s.replace('spk60_', '60s-')}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// Styles
const containerStyle: React.CSSProperties = {
  maxWidth: '800px',
  margin: '0 auto',
  padding: '2rem',
  fontFamily: 'system-ui, -apple-system, sans-serif'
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
  borderRadius: '8px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  textAlign: 'center'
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

const coachingStyle: React.CSSProperties = {
  backgroundColor: '#fff3cd',
  padding: '1rem',
  borderRadius: '8px',
  border: '2px solid #ffc107'
};

const exerciseStyle: React.CSSProperties = {
  backgroundColor: 'white',
  padding: '1rem',
  borderRadius: '6px',
  margin: '1rem 0',
  textAlign: 'left'
};

const summaryStyle: React.CSSProperties = {
  backgroundColor: '#f8f9fa',
  padding: '1.5rem',
  borderRadius: '8px',
  margin: '1rem 0',
  textAlign: 'left'
};

const successStyle: React.CSSProperties = {
  color: '#28a745',
  fontWeight: 'bold'
};

const flowIndicatorStyle: React.CSSProperties = {
  marginTop: '2rem',
  padding: '1rem',
  backgroundColor: '#f8f9fa',
  borderRadius: '8px',
  overflowX: 'auto'
};

const flowPathStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  justifyContent: 'center',
  minWidth: 'fit-content'
};

const flowNodeStyle: React.CSSProperties = {
  padding: '0.25rem 0.75rem',
  borderRadius: '4px',
  fontSize: '0.85rem',
  color: 'white',
  fontWeight: 'bold'
};

const branchIndicatorStyle: React.CSSProperties = {
  fontSize: '0.9rem',
  fontWeight: 'bold',
  color: '#666'
};