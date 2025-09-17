import { useState } from 'react';
import { saveAttempt, logEvent, logEvents, getItems } from '../lib/supabase';
import { Recorder } from '../components/Recorder';
import { SpeakingFlow } from '../components/SpeakingFlow';
import { VocabularyScreen } from '../components/VocabularyScreen';
import { WritingScreen } from '../components/WritingScreen';

export function Home() {
  const [currentAttemptId, setCurrentAttemptId] = useState<string | null>(null);
  const [showRecorder, setShowRecorder] = useState(false);
  const [showFlow, setShowFlow] = useState(false);
  const [showVocabulary, setShowVocabulary] = useState(false);
  const [showWriting, setShowWriting] = useState(false);

  const handleTestSave = async () => {
    try {
      const testAttempt = {
        learner_id: 'test-learner-123',
        started_at: new Date().toISOString(),
        meta: { test: true }
      };

      const result = await saveAttempt(testAttempt);
      console.log('Attempt saved successfully:', result);
      alert('Attempt saved to database!');
    } catch (error) {
      console.error('Failed to save attempt:', error);
      alert('Failed to save attempt. Check console for details.');
    }
  };

  const handleTestFullFlow = async () => {
    try {
      // Create a new attempt
      const attempt = {
        learner_id: 'test-learner-123',
        started_at: new Date().toISOString(),
        meta: { mode: 'test_recording' }
      };

      const savedAttempt = await saveAttempt(attempt);
      console.log('Created attempt:', savedAttempt);

      if (savedAttempt.id) {
        setCurrentAttemptId(savedAttempt.id);
        setShowRecorder(true);

        // Log initial events
        await logEvents([
          {
            attempt_id: savedAttempt.id,
            t: 0,
            type: 'session_started',
            payload: { user_agent: navigator.userAgent }
          },
          {
            attempt_id: savedAttempt.id,
            t: 0.1,
            type: 'item_presented',
            item_id: 'word_hello',
            payload: { content: 'Hello' }
          }
        ]);

        // Fetch and display items (for testing)
        const items = await getItems();
        console.log('Available items:', items);
      }
    } catch (error) {
      console.error('Failed to start flow:', error);
      alert('Failed to start recording flow. Check console.');
    }
  };

  const handleRecordingComplete = async (pauseRatio: number, storageKey: string) => {
    console.log('Recording complete:', { pauseRatio, storageKey });
    alert(`Recording saved! Pause ratio: ${(pauseRatio * 100).toFixed(1)}%`);
  };

  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      {!showFlow && !showVocabulary && !showWriting ? (
        <>
          <h1>Speaking Flow Demo</h1>

          <div style={{ marginBottom: '2rem' }}>
            <button
              onClick={() => setShowFlow(true)}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.2rem',
                cursor: 'pointer',
                marginTop: '1rem',
                backgroundColor: '#9C27B0',
                color: 'white',
                border: 'none',
                borderRadius: '6px'
              }}
            >
              Start Adaptive Flow
            </button>

            <button
              onClick={() => setShowVocabulary(true)}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.2rem',
                cursor: 'pointer',
                marginTop: '1rem',
                marginLeft: '1rem',
                backgroundColor: '#FF5722',
                color: 'white',
                border: 'none',
                borderRadius: '6px'
              }}
            >
              Vocabulary Practice (10 min)
            </button>

            <button
              onClick={() => setShowWriting(true)}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.2rem',
                cursor: 'pointer',
                marginTop: '1rem',
                marginLeft: '1rem',
                backgroundColor: '#3F51B5',
                color: 'white',
                border: 'none',
                borderRadius: '6px'
              }}
            >
              Writing Practice
            </button>

            <button
          onClick={handleTestSave}
          style={{
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            cursor: 'pointer',
            marginTop: '1rem',
            marginLeft: '1rem',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '4px'
          }}
        >
          Test Save to DB
        </button>

        <button
          onClick={handleTestFullFlow}
          style={{
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            cursor: 'pointer',
            marginTop: '1rem',
            marginLeft: '1rem',
            backgroundColor: '#2196F3',
            color: 'white',
            border: 'none',
            borderRadius: '4px'
          }}
        >
          Test Recording Flow
        </button>
      </div>

      {showRecorder && currentAttemptId && (
        <Recorder
          attemptId={currentAttemptId}
          itemId="word_hello"
          onComplete={handleRecordingComplete}
        />
      )}

          {showRecorder && currentAttemptId && (
            <Recorder
              attemptId={currentAttemptId}
              itemId="word_hello"
              onComplete={handleRecordingComplete}
            />
          )}

          {currentAttemptId && (
            <div style={{
              marginTop: '2rem',
              padding: '1rem',
              backgroundColor: '#f5f5f5',
              borderRadius: '4px'
            }}>
              <strong>Current Attempt ID:</strong> {currentAttemptId}
            </div>
          )}
        </>
      ) : showFlow ? (
        <SpeakingFlow />
      ) : showVocabulary ? (
        <VocabularyScreen />
      ) : (
        <WritingScreen />
      )}
    </div>
  );
}