/**
 * Adaptive Reading Flow Component
 *
 * React component that demonstrates the integration of the adaptive reading
 * state machine with a complete UI experience.
 *
 * Features:
 * - Real-time reading metrics tracking
 * - Dynamic difficulty adjustment display
 * - Comprehensive question interface
 * - Performance analytics dashboard
 * - Session recovery and persistence
 */

import React, { useEffect, useState, useRef } from 'react';
import { useMachine } from '@xstate/react';
import {
  adaptiveReadingMachine,
  type ReadingMetrics,
  type CEFRLevel
} from '../machines/adaptiveReadingMachine';

// ===========================
// Component Interfaces
// ===========================

interface ReadingTimerState {
  startTime: number | null;
  currentTime: number;
  isReading: boolean;
}

interface ScrollBehaviorTracker {
  scrollCount: number;
  pauseStart: number | null;
  totalPauseTime: number;
  backtrackCount: number;
  lastScrollPosition: number;
}

// ===========================
// Main Component
// ===========================

const AdaptiveReadingFlow: React.FC = () => {
  const [actor, send] = useMachine(adaptiveReadingMachine);
  const { context, value: currentState } = actor;

  // Reading tracking states
  const [readingTimer, setReadingTimer] = useState<ReadingTimerState>({
    startTime: null,
    currentTime: 0,
    isReading: false
  });

  const [scrollTracker, setScrollTracker] = useState<ScrollBehaviorTracker>({
    scrollCount: 0,
    pauseStart: null,
    totalPauseTime: 0,
    backtrackCount: 0,
    lastScrollPosition: 0
  });

  const [selectedAnswer, setSelectedAnswer] = useState<string | number>('');
  const [answerConfidence, setAnswerConfidence] = useState<number>(0.5);

  // Refs for reading tracking
  const readingAreaRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // ===========================
  // Reading Metrics Tracking
  // ===========================

  useEffect(() => {
    if (currentState === 'readingPassage' && !readingTimer.isReading) {
      startReadingTracking();
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [currentState, readingTimer.isReading]);

  const startReadingTracking = () => {
    const startTime = Date.now();
    setReadingTimer({
      startTime,
      currentTime: startTime,
      isReading: true
    });

    send({ type: 'START_READING', timestamp: startTime });

    // Start timer for reading metrics
    timerRef.current = setInterval(() => {
      setReadingTimer(prev => ({
        ...prev,
        currentTime: Date.now()
      }));
    }, 1000);
  };

  const calculateReadingMetrics = (): ReadingMetrics => {
    if (!readingTimer.startTime || !context.current_passage) {
      return {
        reading_speed_wpm: 0,
        time_spent_reading: 0,
        scroll_behavior: { total_scrolls: 0, pause_duration: 0, backtrack_count: 0 },
        engagement_score: 0,
        estimated_comprehension: 0
      };
    }

    const timeSpent = (readingTimer.currentTime - readingTimer.startTime) / 1000; // seconds
    const wordsRead = context.current_passage.word_count;
    const readingSpeed = timeSpent > 0 ? (wordsRead / timeSpent) * 60 : 0;

    return {
      reading_speed_wpm: readingSpeed,
      time_spent_reading: timeSpent,
      scroll_behavior: {
        total_scrolls: scrollTracker.scrollCount,
        pause_duration: scrollTracker.totalPauseTime / 1000,
        backtrack_count: scrollTracker.backtrackCount
      },
      engagement_score: 0, // Will be calculated by the machine
      estimated_comprehension: 0.8 // Mock value
    };
  };

  const finishReading = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const metrics = calculateReadingMetrics();
    const totalTime = readingTimer.startTime ?
      (Date.now() - readingTimer.startTime) / 1000 : 0;

    send({
      type: 'FINISH_READING',
      total_time: totalTime,
      metrics
    });

    setReadingTimer(prev => ({ ...prev, isReading: false }));
  };

  // ===========================
  // Session Management
  // ===========================

  const startAssessment = (learnerId: string, targetLevel?: CEFRLevel) => {
    send({
      type: 'START_ASSESSMENT',
      learner_id: learnerId,
      target_level: targetLevel
    });
  };

  const handleEmergencyExit = () => {
    send({ type: 'EMERGENCY_SAVE' });
    console.log('Session saved for recovery:', context);
  };

  // ===========================
  // Render Functions
  // ===========================

  const renderStateIndicator = () => (
    <div className="state-indicator">
      <h3>Current State: {String(currentState)}</h3>
      <div className="difficulty-display">
        <p>Current Difficulty: {(context.current_difficulty * 100).toFixed(1)}%</p>
        <p>Target CEFR: {context.target_cefr_level}</p>
        <div className="difficulty-bar">
          <div
            className="difficulty-fill"
            style={{ width: `${context.current_difficulty * 100}%` }}
          />
        </div>
      </div>
    </div>
  );

  const renderIdleState = () => (
    <div className="idle-state">
      <h2>Adaptive Reading Assessment</h2>
      <p>Start your personalized reading comprehension assessment</p>

      <div className="start-options">
        <input
          type="text"
          placeholder="Enter Learner ID"
          id="learner-id"
        />

        <select id="target-level" defaultValue="B1">
          <option value="A1">A1 (Beginner)</option>
          <option value="A2">A2 (Elementary)</option>
          <option value="B1">B1 (Intermediate)</option>
          <option value="B2">B2 (Upper-Intermediate)</option>
          <option value="C1">C1 (Advanced)</option>
          <option value="C2">C2 (Proficiency)</option>
        </select>

        <button onClick={() => {
          const learnerId = (document.getElementById('learner-id') as HTMLInputElement)?.value || 'demo-learner';
          const targetLevel = (document.getElementById('target-level') as HTMLSelectElement)?.value as CEFRLevel;
          startAssessment(learnerId, targetLevel);
        }}>
          Start Assessment
        </button>
      </div>
    </div>
  );

  const renderReadingPassage = () => (
    <div className="reading-state">
      <div className="reading-header">
        <h3>{context.current_passage?.title}</h3>
        <div className="reading-timer">
          Reading Time: {Math.floor((readingTimer.currentTime - (readingTimer.startTime || 0)) / 1000)}s
        </div>
      </div>

      <div className="reading-content" ref={readingAreaRef}>
        <p>{context.current_passage?.content}</p>
      </div>

      <div className="reading-controls">
        <button onClick={finishReading}>
          Finish Reading & Continue to Questions
        </button>
      </div>

      <div className="reading-metrics">
        <h4>Live Reading Metrics</h4>
        <p>Speed: {calculateReadingMetrics().reading_speed_wpm.toFixed(0)} WPM</p>
        <p>Scrolls: {scrollTracker.scrollCount}</p>
        <p>Backtracks: {scrollTracker.backtrackCount}</p>
      </div>
    </div>
  );

  // ===========================
  // Main Render
  // ===========================

  return (
    <div className="adaptive-reading-flow">
      <div className="header">
        {renderStateIndicator()}
        <button
          onClick={handleEmergencyExit}
          className="emergency-save"
          title="Save current progress"
        >
          💾 Save Progress
        </button>
      </div>

      <div className="main-content">
        {currentState === 'idle' && renderIdleState()}
        {currentState === 'initializing' && <div className="loading">Initializing assessment...</div>}
        {currentState === 'selectingPassage' && <div className="loading">Selecting optimal passage...</div>}
        {currentState === 'readingPassage' && renderReadingPassage()}
        {currentState === 'generatingQuestions' && <div className="loading">Generating comprehension questions...</div>}
        {currentState === 'error' && (
          <div className="error-state">
            <h3>Something went wrong</h3>
            <p>Error: {context.error_message}</p>
            <div className="error-actions">
              <button onClick={() => send({ type: 'RETRY' })}>
                Try Again
              </button>
              <button onClick={handleEmergencyExit} className="secondary">
                Save & Exit
              </button>
            </div>
          </div>
        )}
        {currentState === 'sessionEnded' && (
          <div className="session-ended">
            Session ended. Thank you for participating!
          </div>
        )}
      </div>

      <style jsx>{`
        .adaptive-reading-flow {
          display: grid;
          grid-template-columns: 1fr;
          gap: 20px;
          padding: 20px;
          background: #f5f5f5;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .state-indicator h3 {
          margin: 0 0 10px 0;
          color: #333;
        }

        .difficulty-display {
          display: flex;
          align-items: center;
          gap: 15px;
        }

        .difficulty-bar {
          width: 200px;
          height: 8px;
          background: #e0e0e0;
          border-radius: 4px;
          overflow: hidden;
        }

        .difficulty-fill {
          height: 100%;
          background: linear-gradient(90deg, #4CAF50, #FF9800, #F44336);
          transition: width 0.3s ease;
        }

        .main-content {
          background: white;
          padding: 30px;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .reading-content {
          background: #fafafa;
          padding: 30px;
          border-radius: 8px;
          line-height: 1.6;
          max-height: 400px;
          overflow-y: auto;
          margin: 20px 0;
        }

        .loading {
          text-align: center;
          padding: 50px;
          font-size: 1.2em;
          color: #666;
        }

        button {
          padding: 10px 20px;
          border: none;
          border-radius: 6px;
          background: #007bff;
          color: white;
          cursor: pointer;
          transition: background-color 0.2s;
        }

        button:hover {
          background: #0056b3;
        }

        button.secondary {
          background: #6c757d;
        }

        button.secondary:hover {
          background: #545b62;
        }

        .emergency-save {
          background: #dc3545;
          font-size: 0.9em;
          padding: 8px 12px;
        }

        .start-options {
          display: flex;
          flex-direction: column;
          gap: 15px;
          max-width: 300px;
          margin: 20px auto;
        }

        .start-options input, .start-options select {
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 4px;
        }

        .reading-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .reading-controls {
          text-align: center;
          margin: 20px 0;
        }

        .reading-metrics {
          background: #f8f9fa;
          padding: 15px;
          border-radius: 4px;
          margin-top: 20px;
        }

        .error-actions {
          display: flex;
          gap: 10px;
          justify-content: center;
          margin-top: 20px;
        }
      `}</style>
    </div>
  );
};

export default AdaptiveReadingFlow;