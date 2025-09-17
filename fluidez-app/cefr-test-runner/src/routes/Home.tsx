import { useMachine } from '@xstate/react';
import { speakingFlowMachine } from '../machines/speakingFlowMachine';
import { saveAttempt } from '../lib/supabase';
import { useState } from 'react';

export function Home() {
  const [state, send] = useMachine(speakingFlowMachine);
  const [status, setStatus] = useState<string>('');

  const handleTestAttempt = async () => {
    try {
      setStatus('Creating attempt...');
      const attempt = await saveAttempt({
        learner_id: 'test-learner-' + Date.now(),
        meta: { test: true }
      });
      setStatus(`✅ Attempt created with ID: ${attempt.id}`);
    } catch (error) {
      setStatus(`❌ Error: ${error}`);
    }
  };

  return (
    <div style={{ padding: '2rem' }}>
      <h1>Hello</h1>

      <div style={{ marginBottom: '1rem' }}>
        <p>Current state: <strong>{state.value}</strong></p>

        <button
          onClick={() => send({ type: 'START' })}
          style={{
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            marginRight: '0.5rem',
            cursor: 'pointer'
          }}
        >
          Start
        </button>

        {state.value === 'running' && (
          <button
            onClick={() => send({ type: 'STOP' })}
            style={{
              padding: '0.5rem 1rem',
              fontSize: '1rem',
              cursor: 'pointer'
            }}
          >
            Stop
          </button>
        )}
      </div>

      <div style={{
        marginTop: '2rem',
        padding: '1rem',
        background: '#f5f5f5',
        borderRadius: '8px'
      }}>
        <h3>Supabase Test</h3>
        <button
          onClick={handleTestAttempt}
          style={{
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            background: '#10b981',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Test Save Attempt
        </button>

        {status && (
          <p style={{ marginTop: '1rem', fontFamily: 'monospace' }}>
            {status}
          </p>
        )}
      </div>
    </div>
  );
}