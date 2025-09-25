/**
 * Adaptive Reading with AI-Powered Question Generation
 *
 * Integrates the question generation system with the adaptive reading flow
 * to provide dynamic, CEFR-aligned comprehension questions in real-time.
 *
 * Features:
 * - Dynamic question generation based on passage analysis
 * - Real-time difficulty adjustment
 * - Comprehensive question types (MC, cloze, inference, vocabulary)
 * - Quality validation and scoring
 * - Performance analytics and progress tracking
 */

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  generateQuestionsForPassage,
  type Question,
  type QuestionGenerationRequest,
  type GeneratedQuestionSet,
  type CEFRLevel,
  type QuestionType
} from '../lib/questionGenerator';
import { analyzeTextComplexity, type TextComplexity } from '../lib/textComplexityEngine';

// ===========================
// Component Interfaces
// ===========================

interface ReadingSession {
  id: string;
  learner_id: string;
  passage: {
    text: string;
    title: string;
    source?: string;
    estimated_reading_time: number;
  };
  target_level: CEFRLevel;
  current_difficulty: number;
  questions_generated: Question[];
  current_question_index: number;
  answers: UserAnswer[];
  start_time: number;
  completion_status: 'not_started' | 'reading' | 'answering' | 'completed';
  performance_metrics: SessionMetrics;
}

interface UserAnswer {
  question_id: string;
  selected_answer: string | number;
  time_spent_seconds: number;
  confidence_level: number; // 1-5 scale
  is_correct: boolean;
}

interface SessionMetrics {
  reading_time_seconds: number;
  question_answering_time_seconds: number;
  accuracy_percentage: number;
  questions_attempted: number;
  questions_correct: number;
  estimated_comprehension_level: number;
  difficulty_progression: number[];
}

interface AdaptiveReadingQuestionFlowProps {
  initialPassage?: string;
  initialLevel?: CEFRLevel;
  learnerId?: string;
  onSessionComplete?: (session: ReadingSession) => void;
  enableAnalytics?: boolean;
}

// ===========================
// Sample Passages by CEFR Level
// ===========================

const SAMPLE_PASSAGES: Record<CEFRLevel, { title: string; text: string; source: string }> = {
  A1: {
    title: "My Daily Routine",
    text: "Every morning I wake up at 7 o'clock. I brush my teeth and wash my face. Then I eat breakfast with my family. I like to eat toast and drink orange juice. After breakfast, I go to school by bus. My school is not far from my house. I have many friends at school. We play together during lunch time. In the evening, I do my homework and watch TV. I go to bed at 9 o'clock.",
    source: "Sample text"
  },
  A2: {
    title: "A Weekend at the Beach",
    text: "Last Saturday, my family and I decided to spend the day at the beach. The weather forecast said it would be sunny and warm, perfect for swimming and sunbathing. We packed our beach bag with towels, sunscreen, and sandwiches. When we arrived, the beach was already crowded with other families enjoying the beautiful day. My little sister built sandcastles while I played volleyball with some other teenagers. In the afternoon, we had a picnic lunch and then took a long walk along the shore. The sunset was absolutely gorgeous, and we didn't want to leave.",
    source: "Sample text"
  },
  B1: {
    title: "The Impact of Social Media on Modern Communication",
    text: "Social media has revolutionized the way people communicate with each other. Platforms like Facebook, Twitter, and Instagram have made it easier than ever to stay connected with friends and family, regardless of geographical distance. However, this technological advancement has also brought some challenges. Many experts argue that excessive use of social media can lead to decreased face-to-face interaction skills and increased feelings of isolation. Additionally, the spread of misinformation through these platforms has become a significant concern for societies worldwide. Despite these drawbacks, social media continues to play an essential role in how we share information, express opinions, and maintain relationships in the digital age.",
    source: "Sample text"
  },
  B2: {
    title: "Sustainable Urban Development: Challenges and Solutions",
    text: "As the global population continues to urbanize at an unprecedented rate, city planners and policymakers face the enormous challenge of creating sustainable urban environments. The rapid growth of cities has led to numerous problems including traffic congestion, air pollution, inadequate housing, and strain on public services. To address these issues, many cities are implementing innovative solutions such as green building initiatives, efficient public transportation systems, and urban farming projects. Smart city technologies, including IoT sensors and data analytics, are being used to optimize resource consumption and improve quality of life for residents. However, the success of these initiatives requires significant investment, political will, and community engagement to ensure that sustainable development benefits all citizens equally.",
    source: "Sample text"
  },
  C1: {
    title: "The Neuroscience of Language Acquisition",
    text: "Contemporary neuroscientific research has provided unprecedented insights into the mechanisms underlying language acquisition and multilingual competence. Advanced neuroimaging techniques, including functional magnetic resonance imaging (fMRI) and positron emission tomography (PET), have revealed that bilingual individuals demonstrate enhanced executive function and cognitive flexibility compared to their monolingual counterparts. The phenomenon known as the 'bilingual advantage' manifests through superior attention control, working memory capacity, and task-switching abilities. These cognitive benefits appear to stem from the constant need to manage competing linguistic systems, which strengthens the brain's executive control networks. Furthermore, longitudinal studies suggest that multilingualism may provide neuroprotective effects against age-related cognitive decline and delay the onset of dementia symptoms by several years.",
    source: "Sample text"
  },
  C2: {
    title: "Postmodern Discourse and Epistemological Paradigms",
    text: "The epistemological foundations of postmodern intellectual discourse reveal fundamental tensions between traditional notions of objective truth and the contemporary recognition of knowledge as socially constructed and culturally contingent. Deconstructionist methodologies challenge the stability of meaning through systematic interrogation of binary oppositions and hierarchical structures embedded within Western philosophical traditions. This theoretical framework necessitates a radical reconceptualization of knowledge production, wherein the multiplicity of interpretive perspectives supersedes monolithic claims to universal validity. The implications of this paradigmatic shift extend beyond academic discourse, influencing contemporary debates about scientific methodology, historical narratives, and cultural representation in an increasingly interconnected yet epistemologically fragmented global context.",
    source: "Sample text"
  }
};

// ===========================
// Main Component
// ===========================

const AdaptiveReadingQuestionFlow: React.FC<AdaptiveReadingQuestionFlowProps> = ({
  initialPassage,
  initialLevel = 'B1',
  learnerId = 'demo-learner',
  onSessionComplete,
  enableAnalytics = true
}) => {
  // ===========================
  // State Management
  // ===========================

  const [session, setSession] = useState<ReadingSession>({
    id: `session_${Date.now()}`,
    learner_id: learnerId,
    passage: {
      text: initialPassage || SAMPLE_PASSAGES[initialLevel].text,
      title: SAMPLE_PASSAGES[initialLevel].title,
      source: SAMPLE_PASSAGES[initialLevel].source,
      estimated_reading_time: 0
    },
    target_level: initialLevel,
    current_difficulty: 0.5,
    questions_generated: [],
    current_question_index: 0,
    answers: [],
    start_time: 0,
    completion_status: 'not_started',
    performance_metrics: {
      reading_time_seconds: 0,
      question_answering_time_seconds: 0,
      accuracy_percentage: 0,
      questions_attempted: 0,
      questions_correct: 0,
      estimated_comprehension_level: 0.5,
      difficulty_progression: []
    }
  });

  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [passageAnalysis, setPassageAnalysis] = useState<TextComplexity | null>(null);
  const [questionSet, setQuestionSet] = useState<GeneratedQuestionSet | null>(null);

  // UI state
  const [selectedAnswer, setSelectedAnswer] = useState<string | number>('');
  const [answerConfidence, setAnswerConfidence] = useState<number>(3);
  const [questionStartTime, setQuestionStartTime] = useState<number>(0);

  // ===========================
  // Effects and Initialization
  // ===========================

  useEffect(() => {
    initializeSession();
  }, [session.passage.text, session.target_level]);

  const initializeSession = async () => {
    try {
      // Analyze passage complexity
      const analysis = analyzeTextComplexity(session.passage.text);
      setPassageAnalysis(analysis);

      // Estimate reading time (200 WPM average)
      const wordCount = session.passage.text.split(/\s+/).length;
      const estimatedReadingTime = Math.ceil(wordCount / 200);

      setSession(prev => ({
        ...prev,
        passage: {
          ...prev.passage,
          estimated_reading_time: estimatedReadingTime
        }
      }));
    } catch (error) {
      console.error('Failed to initialize session:', error);
      setGenerationError('Failed to analyze passage complexity');
    }
  };

  // ===========================
  // Question Generation
  // ===========================

  const generateQuestionsForSession = useCallback(async () => {
    if (!session.passage.text) return;

    setIsGeneratingQuestions(true);
    setGenerationError(null);

    try {
      const request: QuestionGenerationRequest = {
        passage: session.passage.text,
        target_level: session.target_level,
        question_count: 6, // Generate 6 questions for comprehensive assessment
        question_types: [], // Let system auto-select optimal types
        focus_areas: ['comprehension', 'vocabulary', 'inference']
      };

      const generatedQuestionSet = await generateQuestionsForPassage(
        session.passage.text,
        session.target_level,
        6
      );

      setQuestionSet(generatedQuestionSet);
      setSession(prev => ({
        ...prev,
        questions_generated: generatedQuestionSet.questions
      }));

    } catch (error) {
      console.error('Question generation failed:', error);
      setGenerationError('Failed to generate questions. Please try again.');
    } finally {
      setIsGeneratingQuestions(false);
    }
  }, [session.passage.text, session.target_level]);

  // ===========================
  // Session Flow Management
  // ===========================

  const startReadingSession = () => {
    setSession(prev => ({
      ...prev,
      completion_status: 'reading',
      start_time: Date.now()
    }));
  };

  const finishReading = async () => {
    const readingTime = Date.now() - session.start_time;

    setSession(prev => ({
      ...prev,
      completion_status: 'answering',
      performance_metrics: {
        ...prev.performance_metrics,
        reading_time_seconds: Math.floor(readingTime / 1000)
      }
    }));

    // Generate questions after reading is complete
    await generateQuestionsForSession();
    setQuestionStartTime(Date.now());
  };

  const submitAnswer = () => {
    const currentQuestion = session.questions_generated[session.current_question_index];
    if (!currentQuestion) return;

    const timeSpent = Math.floor((Date.now() - questionStartTime) / 1000);
    const isCorrect = checkAnswer(currentQuestion, selectedAnswer);

    const newAnswer: UserAnswer = {
      question_id: currentQuestion.id,
      selected_answer: selectedAnswer,
      time_spent_seconds: timeSpent,
      confidence_level: answerConfidence,
      is_correct: isCorrect
    };

    setSession(prev => {
      const updatedAnswers = [...prev.answers, newAnswer];
      const questionsAttempted = updatedAnswers.length;
      const questionsCorrect = updatedAnswers.filter(a => a.is_correct).length;
      const accuracyPercentage = questionsAttempted > 0 ? (questionsCorrect / questionsAttempted) * 100 : 0;

      return {
        ...prev,
        answers: updatedAnswers,
        current_question_index: prev.current_question_index + 1,
        performance_metrics: {
          ...prev.performance_metrics,
          questions_attempted: questionsAttempted,
          questions_correct: questionsCorrect,
          accuracy_percentage: accuracyPercentage,
          question_answering_time_seconds: prev.performance_metrics.question_answering_time_seconds + timeSpent,
          difficulty_progression: [...prev.performance_metrics.difficulty_progression, currentQuestion.cognitive_load]
        }
      };
    });

    // Reset for next question
    setSelectedAnswer('');
    setAnswerConfidence(3);
    setQuestionStartTime(Date.now());

    // Check if session is complete
    if (session.current_question_index + 1 >= session.questions_generated.length) {
      completeSession();
    }
  };

  const completeSession = () => {
    setSession(prev => {
      const completedSession = {
        ...prev,
        completion_status: 'completed' as const,
        performance_metrics: {
          ...prev.performance_metrics,
          estimated_comprehension_level: prev.performance_metrics.accuracy_percentage / 100
        }
      };

      if (onSessionComplete) {
        onSessionComplete(completedSession);
      }

      return completedSession;
    });
  };

  // ===========================
  // Helper Functions
  // ===========================

  const checkAnswer = (question: Question, userAnswer: string | number): boolean => {
    if (question.type === 'multiple_choice') {
      return userAnswer === question.correct_answer;
    } else {
      // For text-based answers, do simple string comparison
      const correctStr = String(question.correct_answer).toLowerCase().trim();
      const userStr = String(userAnswer).toLowerCase().trim();
      return correctStr === userStr;
    }
  };

  const currentQuestion = useMemo(() => {
    return session.questions_generated[session.current_question_index] || null;
  }, [session.questions_generated, session.current_question_index]);

  const progressPercentage = useMemo(() => {
    if (session.questions_generated.length === 0) return 0;
    return (session.current_question_index / session.questions_generated.length) * 100;
  }, [session.current_question_index, session.questions_generated.length]);

  // ===========================
  // Level Selection Handler
  // ===========================

  const handleLevelChange = (newLevel: CEFRLevel) => {
    setSession(prev => ({
      ...prev,
      target_level: newLevel,
      passage: {
        text: SAMPLE_PASSAGES[newLevel].text,
        title: SAMPLE_PASSAGES[newLevel].title,
        source: SAMPLE_PASSAGES[newLevel].source,
        estimated_reading_time: 0
      },
      questions_generated: [],
      current_question_index: 0,
      answers: [],
      completion_status: 'not_started'
    }));
  };

  // ===========================
  // Render Functions
  // ===========================

  const renderSessionStart = () => (
    <div className="session-start">
      <div className="header-section">
        <h1 className="title">🎯 Adaptive Reading Assessment</h1>
        <p className="subtitle">
          AI-powered reading comprehension with dynamic question generation
        </p>
      </div>

      <div className="level-selection">
        <h3>Select Your Target Level:</h3>
        <div className="level-buttons">
          {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as CEFRLevel[]).map(level => (
            <button
              key={level}
              onClick={() => handleLevelChange(level)}
              className={`level-button ${session.target_level === level ? 'active' : ''}`}
            >
              <span className="level-code">{level}</span>
              <span className="level-description">
                {level === 'A1' && 'Beginner'}
                {level === 'A2' && 'Elementary'}
                {level === 'B1' && 'Intermediate'}
                {level === 'B2' && 'Upper-Int.'}
                {level === 'C1' && 'Advanced'}
                {level === 'C2' && 'Proficiency'}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="passage-preview">
        <h3>📖 {session.passage.title}</h3>
        <div className="passage-info">
          <span>📊 Target Level: {session.target_level}</span>
          <span>⏱️ Est. Reading: {session.passage.estimated_reading_time} min</span>
          <span>📝 Questions: 6</span>
        </div>

        {passageAnalysis && (
          <div className="complexity-analysis">
            <h4>Passage Analysis:</h4>
            <div className="analysis-metrics">
              <span>CEFR Level: <strong>{passageAnalysis.overall_level}</strong></span>
              <span>Confidence: <strong>{(passageAnalysis.confidence * 100).toFixed(0)}%</strong></span>
              <span>Complexity: <strong>{passageAnalysis.complexity_score.toFixed(2)}</strong></span>
            </div>
          </div>
        )}
      </div>

      <button onClick={startReadingSession} className="start-button">
        📚 Start Reading Session
      </button>
    </div>
  );

  const renderReading = () => (
    <div className="reading-phase">
      <div className="reading-header">
        <h2>📖 {session.passage.title}</h2>
        <div className="reading-info">
          <span>🎯 Level: {session.target_level}</span>
          <span>⏱️ Reading...</span>
        </div>
      </div>

      <div className="passage-content">
        <p>{session.passage.text}</p>
      </div>

      <div className="reading-controls">
        <button onClick={finishReading} className="finish-reading-button">
          ✅ Finish Reading & Continue to Questions
        </button>
        <p className="instruction">
          📋 Read carefully - questions will be generated based on this passage
        </p>
      </div>
    </div>
  );

  const renderQuestionGeneration = () => (
    <div className="question-generation">
      <div className="generation-status">
        <h3>🤖 Generating AI-Powered Questions...</h3>
        <div className="loading-animation">
          <div className="spinner"></div>
        </div>
        <p>Analyzing passage complexity and creating CEFR-aligned questions...</p>

        {questionSet && (
          <div className="generation-preview">
            <h4>📊 Question Set Analysis:</h4>
            <div className="analysis-grid">
              <span>Questions Generated: <strong>{questionSet.questions.length}</strong></span>
              <span>Quality Score: <strong>{(questionSet.quality_metrics.average_quality * 100).toFixed(0)}%</strong></span>
              <span>Est. Time: <strong>{questionSet.estimated_time_minutes} min</strong></span>
              <span>Difficulty Match: <strong>{(questionSet.quality_metrics.difficulty_alignment * 100).toFixed(0)}%</strong></span>
            </div>
          </div>
        )}
      </div>

      {generationError && (
        <div className="error-message">
          <h4>⚠️ Generation Error</h4>
          <p>{generationError}</p>
          <button onClick={generateQuestionsForSession} className="retry-button">
            🔄 Retry Generation
          </button>
        </div>
      )}
    </div>
  );

  const renderQuestion = () => {
    if (!currentQuestion) return null;

    return (
      <div className="question-phase">
        <div className="question-header">
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${progressPercentage}%` }}
            ></div>
          </div>
          <div className="question-info">
            <span>Question {session.current_question_index + 1} of {session.questions_generated.length}</span>
            <span>Type: {currentQuestion.type.replace('_', ' ')}</span>
            <span>Level: {currentQuestion.difficulty_level}</span>
          </div>
        </div>

        <div className="question-content">
          <h3 className="question-text">{currentQuestion.question_text}</h3>

          {currentQuestion.type === 'multiple_choice' && currentQuestion.options && (
            <div className="multiple-choice-options">
              {currentQuestion.options.map((option, index) => (
                <label key={index} className="option-label">
                  <input
                    type="radio"
                    name="answer"
                    value={index}
                    checked={selectedAnswer === index}
                    onChange={(e) => setSelectedAnswer(Number(e.target.value))}
                  />
                  <span className="option-text">{option}</span>
                </label>
              ))}
            </div>
          )}

          {currentQuestion.type.includes('cloze') && (
            <div className="text-input">
              <input
                type="text"
                value={selectedAnswer as string}
                onChange={(e) => setSelectedAnswer(e.target.value)}
                placeholder="Enter your answer..."
                className="answer-input"
              />
            </div>
          )}

          {!currentQuestion.type.includes('multiple_choice') && !currentQuestion.type.includes('cloze') && (
            <div className="text-input">
              <textarea
                value={selectedAnswer as string}
                onChange={(e) => setSelectedAnswer(e.target.value)}
                placeholder="Enter your answer..."
                className="answer-textarea"
                rows={3}
              />
            </div>
          )}

          <div className="confidence-selector">
            <label>Confidence Level:</label>
            <div className="confidence-buttons">
              {[1, 2, 3, 4, 5].map(level => (
                <button
                  key={level}
                  onClick={() => setAnswerConfidence(level)}
                  className={`confidence-button ${answerConfidence === level ? 'active' : ''}`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={submitAnswer}
            disabled={!selectedAnswer}
            className="submit-answer-button"
          >
            Submit Answer ➡️
          </button>
        </div>

        {currentQuestion.passage_reference && (
          <div className="passage-reference">
            <h4>📖 Related Passage:</h4>
            <p>"{currentQuestion.passage_reference.target_text}"</p>
          </div>
        )}

        {enableAnalytics && (
          <div className="question-analytics">
            <h4>📊 Question Analytics:</h4>
            <div className="analytics-grid">
              <span>Cognitive Load: {(currentQuestion.cognitive_load * 100).toFixed(0)}%</span>
              <span>Educational Objective: {currentQuestion.educational_objective}</span>
              <span>Time Spent: {Math.floor((Date.now() - questionStartTime) / 1000)}s</span>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderResults = () => (
    <div className="results-phase">
      <div className="results-header">
        <h2>🎉 Assessment Complete!</h2>
        <div className="overall-score">
          <span className="score-value">
            {session.performance_metrics.accuracy_percentage.toFixed(0)}%
          </span>
          <span className="score-label">Overall Accuracy</span>
        </div>
      </div>

      <div className="detailed-results">
        <div className="results-grid">
          <div className="metric-card">
            <h4>📖 Reading Performance</h4>
            <div className="metric-value">{session.performance_metrics.reading_time_seconds}s</div>
            <div className="metric-label">Reading Time</div>
          </div>

          <div className="metric-card">
            <h4>❓ Question Performance</h4>
            <div className="metric-value">
              {session.performance_metrics.questions_correct}/{session.performance_metrics.questions_attempted}
            </div>
            <div className="metric-label">Correct Answers</div>
          </div>

          <div className="metric-card">
            <h4>⏱️ Response Time</h4>
            <div className="metric-value">
              {Math.floor(session.performance_metrics.question_answering_time_seconds / session.performance_metrics.questions_attempted)}s
            </div>
            <div className="metric-label">Avg per Question</div>
          </div>

          <div className="metric-card">
            <h4>🧠 Comprehension</h4>
            <div className="metric-value">
              {(session.performance_metrics.estimated_comprehension_level * 100).toFixed(0)}%
            </div>
            <div className="metric-label">Estimated Level</div>
          </div>
        </div>

        {questionSet && (
          <div className="question-set-quality">
            <h4>🎯 Question Set Quality:</h4>
            <div className="quality-metrics">
              <span>Overall Quality: <strong>{(questionSet.quality_metrics.average_quality * 100).toFixed(0)}%</strong></span>
              <span>CEFR Alignment: <strong>{(questionSet.quality_metrics.difficulty_alignment * 100).toFixed(0)}%</strong></span>
              <span>Educational Value: <strong>{(questionSet.quality_metrics.educational_value * 100).toFixed(0)}%</strong></span>
            </div>
          </div>
        )}
      </div>

      <div className="results-actions">
        <button
          onClick={() => setSession(prev => ({
            ...prev,
            completion_status: 'not_started',
            questions_generated: [],
            current_question_index: 0,
            answers: [],
            start_time: 0
          }))}
          className="restart-button"
        >
          🔄 Try Another Passage
        </button>
      </div>
    </div>
  );

  // ===========================
  // Main Render
  // ===========================

  return (
    <div className="adaptive-reading-question-flow">
      <div className="container">
        {session.completion_status === 'not_started' && renderSessionStart()}
        {session.completion_status === 'reading' && renderReading()}
        {session.completion_status === 'answering' && isGeneratingQuestions && renderQuestionGeneration()}
        {session.completion_status === 'answering' && !isGeneratingQuestions && currentQuestion && renderQuestion()}
        {session.completion_status === 'completed' && renderResults()}
      </div>

      <style jsx>{`
        .adaptive-reading-question-flow {
          max-width: 1000px;
          margin: 0 auto;
          padding: 20px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }

        .container {
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }

        .session-start {
          padding: 40px;
          text-align: center;
        }

        .title {
          font-size: 2.5em;
          font-weight: bold;
          color: #333;
          margin: 0 0 10px 0;
        }

        .subtitle {
          font-size: 1.1em;
          color: #666;
          margin: 0 0 40px 0;
        }

        .level-selection {
          margin: 40px 0;
        }

        .level-selection h3 {
          font-size: 1.3em;
          color: #444;
          margin-bottom: 20px;
        }

        .level-buttons {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: 12px;
          margin: 20px 0;
        }

        .level-button {
          padding: 15px 12px;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          background: white;
          cursor: pointer;
          transition: all 0.2s ease;
          text-align: center;
        }

        .level-button:hover {
          border-color: #007bff;
          background: #f8f9ff;
        }

        .level-button.active {
          border-color: #007bff;
          background: #007bff;
          color: white;
        }

        .level-code {
          display: block;
          font-size: 1.2em;
          font-weight: bold;
        }

        .level-description {
          display: block;
          font-size: 0.8em;
          opacity: 0.8;
          margin-top: 4px;
        }

        .passage-preview {
          background: #f8f9fa;
          padding: 30px;
          border-radius: 8px;
          margin: 30px 0;
          text-align: left;
        }

        .passage-preview h3 {
          font-size: 1.4em;
          color: #333;
          margin: 0 0 15px 0;
        }

        .passage-info {
          display: flex;
          gap: 20px;
          margin: 15px 0;
          flex-wrap: wrap;
        }

        .passage-info span {
          background: white;
          padding: 8px 12px;
          border-radius: 6px;
          font-size: 0.9em;
          border: 1px solid #e0e0e0;
        }

        .complexity-analysis {
          margin-top: 20px;
          padding-top: 20px;
          border-top: 1px solid #e0e0e0;
        }

        .complexity-analysis h4 {
          color: #555;
          margin: 0 0 10px 0;
        }

        .analysis-metrics {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 10px;
        }

        .analysis-metrics span {
          background: white;
          padding: 8px 12px;
          border-radius: 4px;
          font-size: 0.85em;
          border: 1px solid #ddd;
        }

        .start-button {
          background: #007bff;
          color: white;
          padding: 15px 30px;
          border: none;
          border-radius: 8px;
          font-size: 1.1em;
          font-weight: bold;
          cursor: pointer;
          transition: background-color 0.2s;
        }

        .start-button:hover {
          background: #0056b3;
        }

        .reading-phase {
          padding: 40px;
        }

        .reading-header {
          text-align: center;
          margin-bottom: 30px;
        }

        .reading-header h2 {
          font-size: 1.8em;
          color: #333;
          margin: 0 0 10px 0;
        }

        .reading-info {
          display: flex;
          justify-content: center;
          gap: 20px;
        }

        .reading-info span {
          background: #f8f9fa;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 0.9em;
        }

        .passage-content {
          background: #fafafa;
          padding: 30px;
          border-radius: 8px;
          line-height: 1.7;
          font-size: 1.1em;
          margin: 30px 0;
        }

        .reading-controls {
          text-align: center;
          margin: 30px 0;
        }

        .finish-reading-button {
          background: #28a745;
          color: white;
          padding: 15px 25px;
          border: none;
          border-radius: 8px;
          font-size: 1em;
          font-weight: bold;
          cursor: pointer;
          margin-bottom: 15px;
        }

        .finish-reading-button:hover {
          background: #1e7e34;
        }

        .instruction {
          color: #666;
          font-style: italic;
          margin: 0;
        }

        .question-generation {
          padding: 60px 40px;
          text-align: center;
        }

        .generation-status h3 {
          font-size: 1.6em;
          color: #333;
          margin: 0 0 30px 0;
        }

        .loading-animation {
          margin: 30px 0;
        }

        .spinner {
          width: 40px;
          height: 40px;
          border: 4px solid #f3f3f3;
          border-top: 4px solid #007bff;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .generation-preview {
          background: #f8f9fa;
          padding: 20px;
          border-radius: 8px;
          margin: 30px auto;
          max-width: 500px;
          text-align: left;
        }

        .generation-preview h4 {
          margin: 0 0 15px 0;
          color: #555;
        }

        .analysis-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }

        .analysis-grid span {
          background: white;
          padding: 8px 12px;
          border-radius: 4px;
          font-size: 0.9em;
        }

        .error-message {
          background: #fff3cd;
          border: 1px solid #ffeaa7;
          border-radius: 8px;
          padding: 20px;
          margin: 20px 0;
          text-align: center;
        }

        .error-message h4 {
          color: #856404;
          margin: 0 0 10px 0;
        }

        .retry-button {
          background: #ffc107;
          color: #212529;
          padding: 10px 20px;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          margin-top: 15px;
        }

        .question-phase {
          padding: 40px;
        }

        .question-header {
          margin-bottom: 30px;
        }

        .progress-bar {
          width: 100%;
          height: 8px;
          background: #e9ecef;
          border-radius: 4px;
          overflow: hidden;
          margin-bottom: 15px;
        }

        .progress-fill {
          height: 100%;
          background: #007bff;
          transition: width 0.3s ease;
        }

        .question-info {
          display: flex;
          justify-content: space-between;
          font-size: 0.9em;
          color: #666;
        }

        .question-content {
          background: #fafafa;
          padding: 30px;
          border-radius: 8px;
          margin: 20px 0;
        }

        .question-text {
          font-size: 1.3em;
          color: #333;
          margin: 0 0 25px 0;
          line-height: 1.4;
        }

        .multiple-choice-options {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin: 20px 0;
        }

        .option-label {
          display: flex;
          align-items: center;
          padding: 15px;
          background: white;
          border: 2px solid #e9ecef;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .option-label:hover {
          border-color: #007bff;
          background: #f8f9ff;
        }

        .option-label input[type="radio"] {
          margin-right: 12px;
        }

        .option-text {
          font-size: 1em;
          color: #333;
        }

        .text-input {
          margin: 20px 0;
        }

        .answer-input, .answer-textarea {
          width: 100%;
          padding: 15px;
          border: 2px solid #e9ecef;
          border-radius: 8px;
          font-size: 1em;
          transition: border-color 0.2s ease;
        }

        .answer-input:focus, .answer-textarea:focus {
          outline: none;
          border-color: #007bff;
        }

        .confidence-selector {
          margin: 25px 0;
        }

        .confidence-selector label {
          display: block;
          font-weight: bold;
          margin-bottom: 10px;
          color: #555;
        }

        .confidence-buttons {
          display: flex;
          gap: 8px;
        }

        .confidence-button {
          width: 40px;
          height: 40px;
          border: 2px solid #e9ecef;
          border-radius: 50%;
          background: white;
          cursor: pointer;
          font-weight: bold;
          transition: all 0.2s ease;
        }

        .confidence-button:hover {
          border-color: #007bff;
          background: #f8f9ff;
        }

        .confidence-button.active {
          border-color: #007bff;
          background: #007bff;
          color: white;
        }

        .submit-answer-button {
          background: #28a745;
          color: white;
          padding: 12px 25px;
          border: none;
          border-radius: 8px;
          font-size: 1em;
          font-weight: bold;
          cursor: pointer;
          transition: background-color 0.2s;
          margin-top: 20px;
        }

        .submit-answer-button:hover:not(:disabled) {
          background: #1e7e34;
        }

        .submit-answer-button:disabled {
          background: #6c757d;
          cursor: not-allowed;
        }

        .passage-reference {
          background: #e3f2fd;
          border-left: 4px solid #2196f3;
          padding: 20px;
          margin: 20px 0;
          border-radius: 0 8px 8px 0;
        }

        .passage-reference h4 {
          color: #1976d2;
          margin: 0 0 10px 0;
        }

        .question-analytics {
          background: #f1f8ff;
          padding: 20px;
          border-radius: 8px;
          margin: 20px 0;
        }

        .question-analytics h4 {
          color: #0066cc;
          margin: 0 0 15px 0;
        }

        .analytics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 10px;
        }

        .analytics-grid span {
          background: white;
          padding: 10px;
          border-radius: 4px;
          font-size: 0.9em;
        }

        .results-phase {
          padding: 40px;
          text-align: center;
        }

        .results-header {
          margin-bottom: 40px;
        }

        .results-header h2 {
          font-size: 2em;
          color: #333;
          margin: 0 0 20px 0;
        }

        .overall-score {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin: 20px 0;
        }

        .score-value {
          font-size: 3em;
          font-weight: bold;
          color: #28a745;
        }

        .score-label {
          font-size: 1.1em;
          color: #666;
          margin-top: 5px;
        }

        .results-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin: 30px 0;
        }

        .metric-card {
          background: #f8f9fa;
          padding: 25px;
          border-radius: 8px;
          text-align: center;
        }

        .metric-card h4 {
          color: #555;
          margin: 0 0 15px 0;
          font-size: 1em;
        }

        .metric-value {
          font-size: 2em;
          font-weight: bold;
          color: #007bff;
          margin: 10px 0;
        }

        .metric-label {
          color: #666;
          font-size: 0.9em;
        }

        .question-set-quality {
          background: #f8f9fa;
          padding: 25px;
          border-radius: 8px;
          margin: 30px 0;
          text-align: left;
        }

        .question-set-quality h4 {
          color: #555;
          margin: 0 0 15px 0;
          text-align: center;
        }

        .quality-metrics {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 15px;
        }

        .quality-metrics span {
          background: white;
          padding: 12px;
          border-radius: 6px;
          text-align: center;
        }

        .results-actions {
          margin: 40px 0;
        }

        .restart-button {
          background: #007bff;
          color: white;
          padding: 15px 30px;
          border: none;
          border-radius: 8px;
          font-size: 1.1em;
          font-weight: bold;
          cursor: pointer;
          transition: background-color 0.2s;
        }

        .restart-button:hover {
          background: #0056b3;
        }

        @media (max-width: 768px) {
          .adaptive-reading-question-flow {
            padding: 10px;
          }

          .container {
            margin: 0;
          }

          .session-start, .reading-phase, .question-generation, .question-phase, .results-phase {
            padding: 20px;
          }

          .level-buttons {
            grid-template-columns: repeat(2, 1fr);
          }

          .results-grid {
            grid-template-columns: 1fr;
          }

          .quality-metrics {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};

export default AdaptiveReadingQuestionFlow;