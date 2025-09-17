import { useState, useEffect, useRef } from 'react';
import { ItemRenderer, BaseItem } from './ItemRenderer';
import {
  generateVocabularyExercises,
  calculateScore,
  GeneratedItem
} from '../utils/vocabularyGenerator';
import { saveAttempt, logEvent, logEvents, completeAttempt } from '../lib/supabase';

interface VocabularyScreenProps {
  bands?: string[];
  numMCQ?: number;
  numCloze?: number;
  timeLimit?: number; // in minutes
}

export function VocabularyScreen({
  bands = ['A1', 'A2', 'B1', 'B2'],
  numMCQ = 8,
  numCloze = 4,
  timeLimit = 10
}: VocabularyScreenProps) {
  const [items, setItems] = useState<GeneratedItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<Map<string, any>>(new Map());
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [startTime] = useState(Date.now());
  const [timeRemaining, setTimeRemaining] = useState(timeLimit * 60);
  const [isComplete, setIsComplete] = useState(false);
  const [score, setScore] = useState<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize attempt and generate items
  useEffect(() => {
    initializeSession();
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // Start timer
  useEffect(() => {
    if (attemptId && !isComplete) {
      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [attemptId, isComplete]);

  const initializeSession = async () => {
    try {
      // Generate items
      const generatedItems = generateVocabularyExercises(numMCQ, numCloze, bands);
      setItems(generatedItems);

      // Create attempt
      const attempt = {
        learner_id: 'user-' + Date.now(),
        started_at: new Date().toISOString(),
        meta: {
          type: 'vocabulary',
          bands: bands.join(','),
          numItems: generatedItems.length
        }
      };

      const savedAttempt = await saveAttempt(attempt);
      if (savedAttempt.id) {
        setAttemptId(savedAttempt.id);

        // Log session start
        await logEvent({
          attempt_id: savedAttempt.id,
          t: 0,
          type: 'vocabulary_session_started',
          payload: {
            numMCQ,
            numCloze,
            bands,
            totalItems: generatedItems.length
          }
        });

        // Log items presented
        const itemEvents = generatedItems.map((item, index) => ({
          attempt_id: savedAttempt.id,
          t: 0.1 + index * 0.01,
          type: 'item_presented',
          item_id: item.id,
          payload: {
            itemType: item.type,
            band: item.band,
            index
          }
        }));

        await logEvents(itemEvents);
      }
    } catch (error) {
      console.error('Failed to initialize session:', error);
    }
  };

  const handleItemSubmit = async (itemId: string, response: any, isCorrect?: boolean) => {
    if (!attemptId) return;

    // Store response
    const newResponses = new Map(responses);
    newResponses.set(itemId, { answer: response, isCorrect, time: Date.now() - startTime });
    setResponses(newResponses);

    // Log response event
    await logEvent({
      attempt_id: attemptId,
      t: (Date.now() - startTime) / 1000,
      type: 'item_response',
      item_id: itemId,
      payload: {
        response,
        isCorrect,
        timeSpent: Date.now() - startTime
      }
    });

    // Move to next item or complete
    if (currentIndex < items.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = async () => {
    if (isComplete || !attemptId) return;

    setIsComplete(true);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    // Calculate final score
    const finalScore = calculateScore(items, responses);
    setScore(finalScore);

    // Log completion
    await logEvent({
      attempt_id: attemptId,
      t: (Date.now() - startTime) / 1000,
      type: 'vocabulary_session_completed',
      payload: {
        score: finalScore,
        timeSpent: Date.now() - startTime,
        itemsCompleted: responses.size
      }
    });

    // Complete the attempt
    await completeAttempt(attemptId);
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getProgressColor = (): string => {
    const percentage = ((currentIndex + 1) / items.length) * 100;
    if (percentage < 33) return '#ff9800';
    if (percentage < 66) return '#2196F3';
    return '#4CAF50';
  };

  if (items.length === 0) {
    return <div>Loading vocabulary exercises...</div>;
  }

  return (
    <div style={{
      maxWidth: '900px',
      margin: '0 auto',
      padding: '2rem'
    }}>
      {/* Header */}
      <div style={{
        marginBottom: '2rem',
        padding: '1rem',
        backgroundColor: '#f8f9fa',
        borderRadius: '12px'
      }}>
        <h1 style={{ marginBottom: '1rem' }}>Vocabulary Practice</h1>

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1rem'
        }}>
          <div>
            <strong>Question {currentIndex + 1} of {items.length}</strong>
            <span style={{ marginLeft: '1rem', color: '#666' }}>
              Band: {items[currentIndex]?.band}
            </span>
          </div>

          <div style={{
            padding: '0.5rem 1rem',
            backgroundColor: timeRemaining < 60 ? '#ffebee' : '#e3f2fd',
            borderRadius: '6px',
            fontWeight: 'bold',
            color: timeRemaining < 60 ? '#c62828' : '#1976d2'
          }}>
            ⏱ {formatTime(timeRemaining)}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{
          height: '8px',
          backgroundColor: '#e0e0e0',
          borderRadius: '4px',
          overflow: 'hidden'
        }}>
          <div style={{
            height: '100%',
            width: `${((currentIndex + 1) / items.length) * 100}%`,
            backgroundColor: getProgressColor(),
            transition: 'width 0.3s ease'
          }} />
        </div>
      </div>

      {/* Main content */}
      {!isComplete ? (
        <div>
          {attemptId && items[currentIndex] && (
            <ItemRenderer
              item={items[currentIndex] as BaseItem}
              attemptId={attemptId}
              onSubmit={handleItemSubmit}
              disabled={false}
            />
          )}

          <div style={{
            marginTop: '2rem',
            textAlign: 'center'
          }}>
            <button
              onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
              style={{
                padding: '0.5rem 1rem',
                marginRight: '1rem',
                backgroundColor: currentIndex === 0 ? '#ccc' : '#6c757d',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: currentIndex === 0 ? 'not-allowed' : 'pointer'
              }}
            >
              Previous
            </button>

            <button
              onClick={() => {
                if (currentIndex === items.length - 1) {
                  handleComplete();
                } else {
                  setCurrentIndex(currentIndex + 1);
                }
              }}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#2196F3',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              {currentIndex === items.length - 1 ? 'Finish' : 'Skip'}
            </button>
          </div>
        </div>
      ) : (
        // Results screen
        <div style={{
          padding: '2rem',
          backgroundColor: 'white',
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ textAlign: 'center', marginBottom: '2rem' }}>
            🎉 Session Complete!
          </h2>

          {score && (
            <>
              <div style={{
                fontSize: '3rem',
                fontWeight: 'bold',
                textAlign: 'center',
                color: score.percentage >= 70 ? '#4CAF50' : '#ff9800',
                marginBottom: '2rem'
              }}>
                {score.percentage}%
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
                marginBottom: '2rem'
              }}>
                <div style={{
                  padding: '1rem',
                  backgroundColor: '#f8f9fa',
                  borderRadius: '8px'
                }}>
                  <h3>By Type</h3>
                  {Object.entries(score.byType).map(([type, stats]: [string, any]) => (
                    <div key={type} style={{ marginTop: '0.5rem' }}>
                      <strong>{type}:</strong> {stats.correct}/{stats.total} correct
                    </div>
                  ))}
                </div>

                <div style={{
                  padding: '1rem',
                  backgroundColor: '#f8f9fa',
                  borderRadius: '8px'
                }}>
                  <h3>By CEFR Band</h3>
                  {Object.entries(score.byBand).map(([band, stats]: [string, any]) => (
                    <div key={band} style={{ marginTop: '0.5rem' }}>
                      <strong>{band}:</strong> {stats.correct}/{stats.total} correct
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ textAlign: 'center' }}>
                <button
                  onClick={() => window.location.reload()}
                  style={{
                    padding: '0.75rem 2rem',
                    fontSize: '1.1rem',
                    backgroundColor: '#4CAF50',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer'
                  }}
                >
                  Start New Session
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}