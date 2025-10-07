/**
 * Adaptive Reading Flow State Machine
 *
 * Implements sophisticated reading comprehension assessment with real-time
 * difficulty adjustment based on CEFR levels and performance metrics.
 *
 * Key Features:
 * - Dynamic passage complexity adaptation
 * - Multi-modal comprehension assessment
 * - Real-time performance analytics
 * - CEFR-aligned progression
 * - Intelligent question generation
 * - Session persistence and recovery
 */

import { createMachine, assign } from 'xstate';
import { getTextComplexityEngine, type TextComplexity, type CEFRLevel } from '../lib/textComplexityEngine';

// ===========================
// Type Definitions
// ===========================

export interface ReadingPassage {
  id: string;
  title: string;
  content: string;
  text: string; // Plain text for question generation
  source?: string;
  cefr_level: CEFRLevel;
  complexity_analysis: TextComplexity;
  word_count: number;
  estimated_reading_time: number; // seconds
  topic_tags: string[];
  meta?: Record<string, any>;
}

export interface ReadingMetrics {
  reading_speed_wpm: number;
  time_spent_reading: number; // seconds
  scroll_behavior: {
    total_scrolls: number;
    pause_duration: number; // seconds
    backtrack_count: number;
  };
  engagement_score: number; // 0-1
  estimated_comprehension: number; // 0-1
}

export interface Question {
  id: string;
  type: 'multiple_choice' | 'cloze' | 'inference' | 'vocabulary_context' | 'main_idea' | 'detail';
  question_text: string;
  options?: string[]; // for multiple choice
  correct_answer: string | number;
  difficulty_level: number; // 0.0-1.0
  cognitive_load: 'low' | 'medium' | 'high';
  explanation?: string;
  passage_reference?: {
    start_char: number;
    end_char: number;
  };
}

export interface PerformanceData {
  questions_attempted: number;
  questions_correct: number;
  accuracy_rate: number; // 0-1
  response_times: number[]; // milliseconds
  average_response_time: number;
  difficulty_progression: number[]; // track difficulty changes
  confidence_scores: number[]; // 0-1 for each question
}

export interface AdaptationEvent {
  timestamp: number;
  trigger: 'low_performance' | 'high_performance' | 'time_threshold' | 'engagement_drop';
  from_level: number;
  to_level: number;
  reason: string;
  metrics_snapshot: Partial<PerformanceData>;
}

export interface LearnerProfile {
  id: string;
  estimated_cefr_level: CEFRLevel;
  reading_preferences: {
    preferred_topics: string[];
    preferred_passage_length: 'short' | 'medium' | 'long';
    preferred_difficulty: 'comfortable' | 'challenging';
  };
  historical_performance: {
    average_accuracy: number;
    preferred_question_types: string[];
    improvement_trend: number; // -1 to 1
  };
}

// ===========================
// Context Interface
// ===========================

export interface AdaptiveReadingContext {
  // Session Management
  learner_id: string;
  session_id?: string;
  attempt_id?: string;

  // Reading Content
  current_passage: ReadingPassage | null;
  available_passages: ReadingPassage[];

  // Difficulty & Adaptation
  current_difficulty: number; // 0.0-1.0 normalized complexity
  target_cefr_level: CEFRLevel;
  difficulty_bounds: [number, number]; // [min, max] allowed complexity
  adaptation_sensitivity: number; // 0.1-1.0, how quickly to adapt

  // Assessment
  comprehension_questions: Question[];
  current_question_index: number;
  user_responses: Array<{
    question_id: string;
    user_answer: string | number;
    is_correct: boolean;
    response_time: number;
    confidence: number;
  }>;

  // Performance Tracking
  reading_metrics: ReadingMetrics;
  session_performance: PerformanceData;
  adaptation_history: AdaptationEvent[];

  // Learner Profile
  learner_profile: LearnerProfile | null;

  // State Management
  reading_start_time?: number;
  question_start_time?: number;
  error_message?: string;
  recovery_data?: any;

  // Progress Tracking
  passages_completed: number;
  total_reading_time: number;
  improvement_score: number; // session improvement metric
}

// ===========================
// Event Types
// ===========================

export type AdaptiveReadingEvent =
  | { type: 'START_ASSESSMENT'; learner_id: string; target_level?: CEFRLevel }
  | { type: 'RESUME_SESSION'; session_data: Partial<AdaptiveReadingContext> }
  | { type: 'PASSAGE_SELECTED'; passage: ReadingPassage }
  | { type: 'START_READING'; timestamp: number }
  | { type: 'READING_METRICS_UPDATE'; metrics: Partial<ReadingMetrics> }
  | { type: 'FINISH_READING'; total_time: number; metrics: ReadingMetrics }
  | { type: 'QUESTIONS_GENERATED'; questions: Question[] }
  | { type: 'ANSWER_SUBMITTED'; question_id: string; answer: string | number; confidence: number; response_time: number }
  | { type: 'DIFFICULTY_ADJUSTMENT_TRIGGERED'; reason: string }
  | { type: 'ADAPT_TO_PERFORMANCE' }
  | { type: 'CONTINUE_ASSESSMENT' }
  | { type: 'SKIP_QUESTION' }
  | { type: 'REVIEW_RESULTS' }
  | { type: 'END_SESSION' }
  | { type: 'ERROR_OCCURRED'; error: string }
  | { type: 'RETRY' }
  | { type: 'EMERGENCY_SAVE' };

// ===========================
// Adaptive Logic Functions
// ===========================

/**
 * Calculate adaptive difficulty based on performance
 */
function calculateAdaptiveDifficulty(
  currentDifficulty: number,
  performance: PerformanceData,
  adaptationSensitivity: number,
  bounds: [number, number]
): number {
  const { accuracy_rate, average_response_time, questions_attempted } = performance;

  // Need minimum questions for meaningful adaptation
  if (questions_attempted < 3) return currentDifficulty;

  let adjustmentFactor = 0;

  // Performance-based adjustment (primary factor)
  if (accuracy_rate > 0.85) {
    // High accuracy - increase difficulty
    adjustmentFactor += 0.1 * adaptationSensitivity;
  } else if (accuracy_rate < 0.60) {
    // Low accuracy - decrease difficulty
    adjustmentFactor -= 0.15 * adaptationSensitivity;
  }

  // Response time adjustment (secondary factor)
  if (average_response_time < 8000) { // Less than 8 seconds average
    // Quick responses might indicate too easy
    adjustmentFactor += 0.05 * adaptationSensitivity;
  } else if (average_response_time > 30000) { // More than 30 seconds
    // Slow responses might indicate too difficult
    adjustmentFactor -= 0.05 * adaptationSensitivity;
  }

  // Apply bounds
  const newDifficulty = Math.max(bounds[0], Math.min(bounds[1], currentDifficulty + adjustmentFactor));

  return newDifficulty;
}

/**
 * Select optimal passage based on difficulty and learner profile
 */
function selectOptimalPassage(
  availablePassages: ReadingPassage[],
  targetDifficulty: number,
  learnerProfile: LearnerProfile | null,
  completedPassageIds: string[] = []
): ReadingPassage | null {
  // Filter out completed passages
  const uncompletedPassages = availablePassages.filter(p => !completedPassageIds.includes(p.id));

  if (uncompletedPassages.length === 0) return null;

  // Score passages based on difficulty match and preferences
  const scoredPassages = uncompletedPassages.map(passage => {
    let score = 0;

    // Difficulty match (primary factor - 60% weight)
    const difficultyDifference = Math.abs(passage.complexity_analysis.complexity_score - targetDifficulty);
    score += (1 - difficultyDifference) * 0.6;

    // Topic preference (20% weight)
    if (learnerProfile?.reading_preferences.preferred_topics) {
      const topicMatch = passage.topic_tags.some(tag =>
        learnerProfile.reading_preferences.preferred_topics.includes(tag)
      );
      if (topicMatch) score += 0.2;
    }

    // Length preference (10% weight)
    const wordCount = passage.word_count;
    const lengthCategory = wordCount < 200 ? 'short' : wordCount > 400 ? 'long' : 'medium';
    if (learnerProfile?.reading_preferences.preferred_passage_length === lengthCategory) {
      score += 0.1;
    }

    // Variety bonus (10% weight) - prefer different topics
    const recentTopics = completedPassageIds.slice(-3); // Last 3 passages
    const isDifferentFromRecent = !passage.topic_tags.some(tag =>
      availablePassages.filter(p => recentTopics.includes(p.id))
        .some(rp => rp.topic_tags.includes(tag))
    );
    if (isDifferentFromRecent) score += 0.1;

    return { passage, score };
  });

  // Sort by score and return best match
  scoredPassages.sort((a, b) => b.score - a.score);
  return scoredPassages[0]?.passage || null;
}

/**
 * Generate adaptive comprehension questions
 */
function generateComprehensionQuestions(
  passage: ReadingPassage,
  targetDifficulty: number,
  questionCount: number = 5
): Question[] {
  // Simple mock implementation for immediate display
  // This generates basic template questions that will work for testing
  const questions: Question[] = [];

  // Extract sentences from passage for question generation
  const sentences = passage.text.split(/[.!?]+/).filter(s => s.trim().length > 10);

  for (let i = 0; i < questionCount; i++) {
    const sentenceIndex = Math.min(i, sentences.length - 1);
    const sentence = sentences[sentenceIndex]?.trim() || 'The passage discusses various topics';

    // Extract key words from sentence
    const words = sentence.split(' ').filter(w => w.length > 3);
    const keyWord = words[Math.floor(words.length / 2)] || 'topic';

    const difficulty = Math.max(0.1, Math.min(0.9, targetDifficulty + (Math.random() - 0.5) * 0.3));

    questions.push({
      id: `q_${passage.id}_${i + 1}`,
      type: 'multiple_choice',
      question_text: `According to the passage, what is mentioned about "${keyWord}"?`,
      correct_answer: 0,
      difficulty_level: difficulty,
      cognitive_load: difficulty < 0.4 ? 'low' : difficulty < 0.7 ? 'medium' : 'high',
      options: [
        sentence.substring(0, 50) + '...',
        'This is not mentioned in the passage',
        'The opposite is stated',
        'The passage does not provide this information'
      ]
    });
  }

  return questions;
}

/**
 * Calculate reading engagement score
 */
function calculateEngagementScore(metrics: ReadingMetrics): number {
  const { reading_speed_wpm, time_spent_reading, scroll_behavior } = metrics;

  let engagementScore = 0.5; // Base score

  // Reading speed indicates engagement (too fast or slow = less engaged)
  const optimalWPM = 250;
  const speedRatio = reading_speed_wpm / optimalWPM;
  if (speedRatio >= 0.6 && speedRatio <= 1.4) {
    engagementScore += 0.2;
  }

  // Scroll behavior
  if (scroll_behavior.backtrack_count > 0) {
    engagementScore += 0.15; // Re-reading indicates engagement
  }

  if (scroll_behavior.pause_duration > 10) {
    engagementScore += 0.15; // Pausing to think
  }

  return Math.max(0, Math.min(1, engagementScore));
}

// ===========================
// State Machine Definition
// ===========================

export const adaptiveReadingMachine = createMachine({
  id: 'adaptiveReading',
  types: {} as {
    context: AdaptiveReadingContext;
    events: AdaptiveReadingEvent;
  },
  initial: 'idle',
  context: {
    // Session
    learner_id: '',
    current_passage: null,
    available_passages: [],

    // Difficulty
    current_difficulty: 0.5, // Start at intermediate level
    target_cefr_level: 'B1',
    difficulty_bounds: [0.1, 0.9],
    adaptation_sensitivity: 0.7,

    // Assessment
    comprehension_questions: [],
    current_question_index: 0,
    user_responses: [],

    // Performance
    reading_metrics: {
      reading_speed_wpm: 0,
      time_spent_reading: 0,
      scroll_behavior: {
        total_scrolls: 0,
        pause_duration: 0,
        backtrack_count: 0
      },
      engagement_score: 0,
      estimated_comprehension: 0
    },
    session_performance: {
      questions_attempted: 0,
      questions_correct: 0,
      accuracy_rate: 0,
      response_times: [],
      average_response_time: 0,
      difficulty_progression: [],
      confidence_scores: []
    },
    adaptation_history: [],

    // Profile
    learner_profile: null,

    // Progress
    passages_completed: 0,
    total_reading_time: 0,
    improvement_score: 0
  },

  states: {
    idle: {
      on: {
        START_ASSESSMENT: {
          target: 'initializing',
          actions: assign(({ event }) => ({
            learner_id: event.learner_id,
            target_cefr_level: event.target_level || 'B1',
            session_id: `session_${Date.now()}`
          }))
        },

        RESUME_SESSION: {
          target: 'resumingSession',
          actions: assign(({ context, event }) => ({
            ...context,
            ...event.session_data
          }))
        }
      }
    },

    initializing: {
      entry: [
        // Initialize learner profile and difficulty bounds
        assign(({ context }) => {
          const cefrLevelMap: Record<CEFRLevel, number> = {
            'A1': 0.2, 'A2': 0.3, 'B1': 0.5, 'B2': 0.7, 'C1': 0.8, 'C2': 0.9
          };

          const baseDifficulty = cefrLevelMap[context.target_cefr_level];

          return {
            current_difficulty: baseDifficulty,
            difficulty_bounds: [
              Math.max(0.1, baseDifficulty - 0.3),
              Math.min(0.9, baseDifficulty + 0.3)
            ] as [number, number],
            attempt_id: `attempt_${Date.now()}`
          };
        })
      ],

      on: {
        ERROR_OCCURRED: {
          target: 'error',
          actions: assign(({ event }) => ({
            error_message: event.error
          }))
        }
      },

      after: {
        1000: { target: 'selectingPassage' } // Allow time for initialization
      }
    },

    resumingSession: {
      // Restore session state and continue from where left off
      entry: [
        assign(() => ({
          recovery_data: { recovered_at: Date.now() }
        }))
      ],

      always: [
        {
          target: 'comprehensionTest',
          guard: ({ context }) => context.comprehension_questions.length > 0 &&
                            context.current_question_index < context.comprehension_questions.length
        },
        {
          target: 'readingPassage',
          guard: ({ context }) => context.current_passage !== null
        },
        {
          target: 'selectingPassage'
        }
      ]
    },

    selectingPassage: {
      entry: [
        assign(({ context }) => {
          // Mock passage selection - in production, fetch from database
          const passageText = `The integration of digital technology in modern education has revolutionized learning methodologies across the globe. From interactive whiteboards to personalized learning platforms, technology has transformed the traditional classroom into a dynamic environment where students can engage with content in unprecedented ways. Educational software now adapts to individual learning styles, providing customized feedback and pacing that was impossible in conventional teaching settings.

Research indicates that students using digital tools demonstrate improved critical thinking skills and greater engagement with course material. However, educators emphasize that technology should complement, not replace, fundamental teaching practices. The most effective implementations combine innovative digital resources with proven pedagogical techniques, creating a balanced approach that maximizes student outcomes.

Despite these advantages, challenges remain. Not all students have equal access to technology, creating a digital divide that can exacerbate existing educational inequalities. Schools in underserved communities often lack the infrastructure and resources necessary to fully leverage digital learning tools. Additionally, teachers require comprehensive training to effectively integrate technology into their curricula, a process that demands time and institutional support.

Looking forward, the future of educational technology appears promising. Artificial intelligence and machine learning are beginning to offer even more sophisticated personalization, while virtual reality opens new possibilities for immersive learning experiences. As these technologies mature, the educational landscape will continue to evolve, presenting both opportunities and challenges for learners and educators alike.`;

          const mockPassages: ReadingPassage[] = [
            {
              id: 'passage_1',
              title: 'Digital Technology in Education',
              content: passageText,
              text: passageText, // Add text field for question generation
              cefr_level: 'B2',
              complexity_analysis: getTextComplexityEngine().analyzeComplexity(passageText),
              word_count: passageText.split(/\s+/).length,
              estimated_reading_time: Math.ceil(passageText.split(/\s+/).length / 250 * 60),
              topic_tags: ['technology', 'education']
            }
          ];

          const selectedPassage = selectOptimalPassage(
            mockPassages,
            context.current_difficulty,
            context.learner_profile,
            [] // TODO: Track completed passages
          );

          return {
            available_passages: mockPassages,
            current_passage: selectedPassage
          };
        })
      ],

      always: [
        {
          target: 'readingPassage',
          guard: ({ context }) => context.current_passage !== null
        },
        {
          target: 'error',
          actions: assign(() => ({
            error_message: 'No suitable passages available'
          }))
        }
      ],

      on: {
        PASSAGE_SELECTED: {
          target: 'readingPassage',
          actions: assign(({ event }) => ({
            current_passage: event.passage
          }))
        }
      }
    },

    readingPassage: {
      entry: [
        assign(() => ({
          reading_start_time: Date.now()
        }))
      ],

      on: {
        START_READING: {
          actions: assign(({ event }) => ({
            reading_start_time: event.timestamp
          }))
        },

        READING_METRICS_UPDATE: {
          actions: assign(({ context, event }) => ({
            reading_metrics: {
              ...context.reading_metrics,
              ...event.metrics
            }
          }))
        },

        FINISH_READING: {
          target: 'generatingQuestions',
          actions: assign(({ context, event }) => {
            const engagement = calculateEngagementScore(event.metrics);

            return {
              reading_metrics: {
                ...event.metrics,
                engagement_score: engagement
              },
              total_reading_time: context.total_reading_time + event.total_time
            };
          })
        }
      }
    },

    generatingQuestions: {
      entry: [
        assign(({ context }) => {
          if (!context.current_passage) return {};

          const questions = generateComprehensionQuestions(
            context.current_passage,
            context.current_difficulty,
            5
          );

          return {
            comprehension_questions: questions,
            current_question_index: 0,
            question_start_time: Date.now()
          };
        })
      ],

      after: {
        2000: 'comprehensionTest' // Simulate question generation delay
      },

      on: {
        QUESTIONS_GENERATED: {
          target: 'comprehensionTest',
          actions: assign(({ event }) => ({
            comprehension_questions: event.questions,
            current_question_index: 0
          }))
        }
      }
    },

    comprehensionTest: {
      entry: [
        assign(() => ({
          question_start_time: Date.now()
        }))
      ],

      on: {
        ANSWER_SUBMITTED: {
          target: 'evaluatingResponse',
          actions: assign(({ context, event }) => {
            const currentQuestion = context.comprehension_questions[context.current_question_index];
            const isCorrect = event.answer === currentQuestion?.correct_answer;

            const response = {
              question_id: event.question_id,
              user_answer: event.answer,
              is_correct: isCorrect,
              response_time: event.response_time,
              confidence: event.confidence
            };

            return {
              user_responses: [...context.user_responses, response],
              session_performance: {
                ...context.session_performance,
                questions_attempted: context.session_performance.questions_attempted + 1,
                questions_correct: context.session_performance.questions_correct + (isCorrect ? 1 : 0),
                response_times: [...context.session_performance.response_times, event.response_time],
                confidence_scores: [...context.session_performance.confidence_scores, event.confidence]
              }
            };
          })
        },

        SKIP_QUESTION: {
          target: 'evaluatingResponse'
        }
      }
    },

    evaluatingResponse: {
      entry: [
        // Update performance metrics
        assign(({ context }) => {
          const performance = context.session_performance;
          const accuracy = performance.questions_attempted > 0
            ? performance.questions_correct / performance.questions_attempted
            : 0;
          const avgResponseTime = performance.response_times.length > 0
            ? performance.response_times.reduce((sum, time) => sum + time, 0) / performance.response_times.length
            : 0;

          return {
            session_performance: {
              ...performance,
              accuracy_rate: accuracy,
              average_response_time: avgResponseTime
            }
          };
        })
      ],

      always: [
        {
          target: 'adaptingDifficulty',
          guard: ({ context }) => {
            // Trigger adaptation after every 3 questions or low performance
            return context.session_performance.questions_attempted % 3 === 0 ||
                   context.session_performance.accuracy_rate < 0.5;
          }
        },
        {
          target: 'nextQuestion',
          guard: ({ context }) => context.current_question_index < context.comprehension_questions.length - 1
        },
        {
          target: 'assessmentComplete'
        }
      ]
    },

    nextQuestion: {
      entry: [
        assign(({ context }) => ({
          current_question_index: context.current_question_index + 1,
          question_start_time: Date.now()
        }))
      ],

      always: 'comprehensionTest'
    },

    adaptingDifficulty: {
      entry: [
        assign(({ context }) => {
          const newDifficulty = calculateAdaptiveDifficulty(
            context.current_difficulty,
            context.session_performance,
            context.adaptation_sensitivity,
            context.difficulty_bounds
          );

          const adaptationEvent: AdaptationEvent = {
            timestamp: Date.now(),
            trigger: context.session_performance.accuracy_rate < 0.5 ? 'low_performance' : 'high_performance',
            from_level: context.current_difficulty,
            to_level: newDifficulty,
            reason: `Accuracy: ${(context.session_performance.accuracy_rate * 100).toFixed(1)}%`,
            metrics_snapshot: {
              questions_attempted: context.session_performance.questions_attempted,
              accuracy_rate: context.session_performance.accuracy_rate,
              average_response_time: context.session_performance.average_response_time
            }
          };

          return {
            current_difficulty: newDifficulty,
            adaptation_history: [...context.adaptation_history, adaptationEvent],
            session_performance: {
              ...context.session_performance,
              difficulty_progression: [...context.session_performance.difficulty_progression, newDifficulty]
            }
          };
        })
      ],

      always: [
        {
          target: 'nextQuestion',
          guard: ({ context }) => context.current_question_index < context.comprehension_questions.length - 1
        },
        {
          target: 'assessmentComplete'
        }
      ],

      on: {
        ADAPT_TO_PERFORMANCE: 'nextQuestion',
        CONTINUE_ASSESSMENT: 'selectingPassage'
      }
    },

    assessmentComplete: {
      entry: [
        // Calculate final improvement score
        assign(({ context }) => {
          const initialDifficulty = context.session_performance.difficulty_progression[0] || context.current_difficulty;
          const finalDifficulty = context.current_difficulty;
          const improvement = finalDifficulty - initialDifficulty;

          return {
            improvement_score: improvement,
            passages_completed: context.passages_completed + 1
          };
        })
      ],

      on: {
        CONTINUE_ASSESSMENT: 'selectingPassage',
        REVIEW_RESULTS: 'showingResults',
        END_SESSION: 'sessionEnded'
      }
    },

    showingResults: {
      on: {
        CONTINUE_ASSESSMENT: 'selectingPassage',
        END_SESSION: 'sessionEnded'
      }
    },

    error: {
      on: {
        RETRY: 'initializing',
        END_SESSION: 'sessionEnded'
      }
    },

    sessionEnded: {
      type: 'final',
      entry: [
        // Save session data
        assign(() => ({
          recovery_data: null // Clear recovery data on normal end
        }))
      ]
    }
  },

  // Global event handlers
  on: {
    ERROR_OCCURRED: {
      target: '.error',
      actions: assign(({ context, event }) => ({
        error_message: event.error,
        recovery_data: {
          state_snapshot: context,
          timestamp: Date.now()
        }
      }))
    },

    EMERGENCY_SAVE: {
      actions: [
        // Save current state for recovery
        assign(({ context }) => ({
          recovery_data: {
            emergency_save: true,
            timestamp: Date.now(),
            context_snapshot: context
          }
        }))
      ]
    }
  }
});

// ===========================
// Helper Functions Export
// ===========================

export {
  calculateAdaptiveDifficulty,
  selectOptimalPassage,
  generateComprehensionQuestions,
  calculateEngagementScore
};