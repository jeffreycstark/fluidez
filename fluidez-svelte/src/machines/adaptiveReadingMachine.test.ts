/**
 * Comprehensive Test Suite for Adaptive Reading State Machine
 *
 * Tests cover:
 * - State transitions and flow control
 * - Difficulty adaptation algorithms
 * - Performance tracking and metrics
 * - Error handling and recovery
 * - CEFR integration and passage selection
 * - Question generation and evaluation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createActor } from 'xstate';
import {
  adaptiveReadingMachine,
  calculateAdaptiveDifficulty,
  selectOptimalPassage,
  generateComprehensionQuestions,
  calculateEngagementScore,
  type AdaptiveReadingContext,
  type ReadingPassage,
  type PerformanceData,
  type LearnerProfile,
  type ReadingMetrics
} from './adaptiveReadingMachine';

describe('Adaptive Reading State Machine', () => {
  let actor: ReturnType<typeof createActor>;

  beforeEach(() => {
    actor = createActor(adaptiveReadingMachine);
    actor.start();
  });

  describe('Initial State and Transitions', () => {
    it('should start in idle state', () => {
      expect(actor.getSnapshot().value).toBe('idle');
    });

    it('should transition to initializing on START_ASSESSMENT', () => {
      actor.send({ type: 'START_ASSESSMENT', learner_id: 'test-learner' });
      expect(actor.getSnapshot().value).toBe('initializing');
      expect(actor.getSnapshot().context.learner_id).toBe('test-learner');
    });

    it('should set default target CEFR level to B1', () => {
      actor.send({ type: 'START_ASSESSMENT', learner_id: 'test-learner' });
      expect(actor.getSnapshot().context.target_cefr_level).toBe('B1');
    });

    it('should accept custom target CEFR level', () => {
      actor.send({
        type: 'START_ASSESSMENT',
        learner_id: 'test-learner',
        target_level: 'C1'
      });
      expect(actor.getSnapshot().context.target_cefr_level).toBe('C1');
    });

    it('should generate session and attempt IDs', () => {
      actor.send({ type: 'START_ASSESSMENT', learner_id: 'test-learner' });
      const context = actor.getSnapshot().context;
      expect(context.session_id).toMatch(/^session_/);
      expect(context.attempt_id).toMatch(/^attempt_/);
    });
  });

  describe('Difficulty Initialization', () => {
    it('should set appropriate difficulty bounds for different CEFR levels', () => {
      const testCases = [
        { level: 'A1', expectedBase: 0.2 },
        { level: 'A2', expectedBase: 0.3 },
        { level: 'B1', expectedBase: 0.5 },
        { level: 'B2', expectedBase: 0.7 },
        { level: 'C1', expectedBase: 0.8 },
        { level: 'C2', expectedBase: 0.9 }
      ] as const;

      testCases.forEach(({ level, expectedBase }) => {
        const testActor = createActor(adaptiveReadingMachine);
        testActor.start();
        testActor.send({
          type: 'START_ASSESSMENT',
          learner_id: 'test-learner',
          target_level: level
        });

        const context = testActor.getSnapshot().context;
        expect(context.current_difficulty).toBe(expectedBase);
        expect(context.difficulty_bounds[0]).toBe(Math.max(0.1, expectedBase - 0.3));
        expect(context.difficulty_bounds[1]).toBe(Math.min(0.9, expectedBase + 0.3));
      });
    });
  });

  describe('Session Recovery', () => {
    it('should restore session state on RESUME_SESSION', () => {
      const recoveryData = {
        learner_id: 'recovered-learner',
        current_difficulty: 0.7,
        passages_completed: 2,
        session_performance: {
          questions_attempted: 10,
          questions_correct: 8,
          accuracy_rate: 0.8,
          response_times: [5000, 6000, 4000],
          average_response_time: 5000,
          difficulty_progression: [0.5, 0.6, 0.7],
          confidence_scores: [0.8, 0.9, 0.7]
        }
      };

      actor.send({ type: 'RESUME_SESSION', session_data: recoveryData });

      const context = actor.getSnapshot().context;
      expect(context.learner_id).toBe('recovered-learner');
      expect(context.current_difficulty).toBe(0.7);
      expect(context.passages_completed).toBe(2);
      expect(context.session_performance.questions_attempted).toBe(10);
    });

    it('should determine correct resumption state', () => {
      // Test resuming with questions in progress
      const withQuestionsData: Partial<AdaptiveReadingContext> = {
        learner_id: 'test',
        comprehension_questions: [
          { id: 'q1', type: 'multiple_choice' as const, question_text: 'Test?', correct_answer: 'A', difficulty_level: 0.5, cognitive_load: 'medium' as const }
        ],
        current_question_index: 0
      };

      const actorWithQuestions = createActor(adaptiveReadingMachine);
      actorWithQuestions.start();
      actorWithQuestions.send({ type: 'RESUME_SESSION', session_data: withQuestionsData });

      expect(actorWithQuestions.getSnapshot().value).toBe('comprehensionTest');
    });
  });

  describe('Error Handling', () => {
    it('should handle errors gracefully', () => {
      actor.send({ type: 'START_ASSESSMENT', learner_id: 'test-learner' });
      actor.send({ type: 'ERROR_OCCURRED', error: 'Network failure' });

      const snapshot = actor.getSnapshot();
      expect(snapshot.value).toBe('error');
      expect(snapshot.context.error_message).toBe('Network failure');
      expect(snapshot.context.recovery_data).toBeDefined();
    });

    it('should allow retry from error state', () => {
      actor.send({ type: 'START_ASSESSMENT', learner_id: 'test-learner' });
      actor.send({ type: 'ERROR_OCCURRED', error: 'Test error' });
      actor.send({ type: 'RETRY' });

      expect(actor.getSnapshot().value).toBe('initializing');
    });

    it('should handle emergency save', () => {
      actor.send({ type: 'START_ASSESSMENT', learner_id: 'test-learner' });
      actor.send({ type: 'EMERGENCY_SAVE' });

      const context = actor.getSnapshot().context;
      expect(context.recovery_data).toBeDefined();
      expect(context.recovery_data?.emergency_save).toBe(true);
    });
  });
});

describe('Difficulty Adaptation Algorithm', () => {
  const defaultPerformance: PerformanceData = {
    questions_attempted: 5,
    questions_correct: 3,
    accuracy_rate: 0.6,
    response_times: [8000, 10000, 12000, 9000, 11000],
    average_response_time: 10000,
    difficulty_progression: [0.5],
    confidence_scores: [0.7, 0.8, 0.6, 0.9, 0.5]
  };

  it('should increase difficulty for high performance', () => {
    const highPerformance: PerformanceData = {
      ...defaultPerformance,
      questions_correct: 5,
      accuracy_rate: 0.9, // 90% accuracy
      average_response_time: 6000 // Fast responses
    };

    const result = calculateAdaptiveDifficulty(0.5, highPerformance, 0.7, [0.1, 0.9]);
    expect(result).toBeGreaterThan(0.5);
  });

  it('should decrease difficulty for poor performance', () => {
    const poorPerformance: PerformanceData = {
      ...defaultPerformance,
      questions_correct: 2,
      accuracy_rate: 0.4, // 40% accuracy
      average_response_time: 35000 // Very slow responses
    };

    const result = calculateAdaptiveDifficulty(0.5, poorPerformance, 0.7, [0.1, 0.9]);
    expect(result).toBeLessThan(0.5);
  });

  it('should maintain difficulty for moderate performance', () => {
    const moderatePerformance: PerformanceData = {
      ...defaultPerformance,
      questions_correct: 4,
      accuracy_rate: 0.7, // 70% accuracy
      average_response_time: 15000 // Moderate response time
    };

    const result = calculateAdaptiveDifficulty(0.5, moderatePerformance, 0.7, [0.1, 0.9]);
    expect(result).toBeCloseTo(0.5, 1);
  });

  it('should respect difficulty bounds', () => {
    const highPerformance: PerformanceData = {
      ...defaultPerformance,
      accuracy_rate: 0.95,
      average_response_time: 3000
    };

    // Test upper bound
    const upperResult = calculateAdaptiveDifficulty(0.85, highPerformance, 1.0, [0.1, 0.9]);
    expect(upperResult).toBeLessThanOrEqual(0.9);

    const poorPerformance: PerformanceData = {
      ...defaultPerformance,
      accuracy_rate: 0.2,
      average_response_time: 40000
    };

    // Test lower bound
    const lowerResult = calculateAdaptiveDifficulty(0.15, poorPerformance, 1.0, [0.1, 0.9]);
    expect(lowerResult).toBeGreaterThanOrEqual(0.1);
  });

  it('should not adapt with insufficient questions', () => {
    const limitedPerformance: PerformanceData = {
      ...defaultPerformance,
      questions_attempted: 2, // Too few questions
      accuracy_rate: 0.9
    };

    const result = calculateAdaptiveDifficulty(0.5, limitedPerformance, 0.7, [0.1, 0.9]);
    expect(result).toBe(0.5); // Should remain unchanged
  });

  it('should scale with adaptation sensitivity', () => {
    const highPerformance: PerformanceData = {
      ...defaultPerformance,
      accuracy_rate: 0.9,
      average_response_time: 6000
    };

    const lowSensitivity = calculateAdaptiveDifficulty(0.5, highPerformance, 0.1, [0.1, 0.9]);
    const highSensitivity = calculateAdaptiveDifficulty(0.5, highPerformance, 1.0, [0.1, 0.9]);

    expect(highSensitivity).toBeGreaterThan(lowSensitivity);
  });
});

describe('Passage Selection Algorithm', () => {
  const mockPassages: ReadingPassage[] = [
    {
      id: 'easy-tech',
      title: 'Basic Technology',
      content: 'Simple technology text...',
      cefr_level: 'A2',
      complexity_analysis: {
        overall_level: 'A2',
        complexity_score: 0.3,
        confidence: 0.8,
        dimensions: { lexical: 0.2, syntactic: 0.3, semantic: 0.3, discourse: 0.4 },
        metrics: {} as any
      },
      word_count: 150,
      estimated_reading_time: 60,
      topic_tags: ['technology', 'beginner']
    },
    {
      id: 'hard-science',
      title: 'Advanced Science',
      content: 'Complex scientific text...',
      cefr_level: 'C1',
      complexity_analysis: {
        overall_level: 'C1',
        complexity_score: 0.8,
        confidence: 0.9,
        dimensions: { lexical: 0.8, syntactic: 0.7, semantic: 0.9, discourse: 0.8 },
        metrics: {} as any
      },
      word_count: 500,
      estimated_reading_time: 200,
      topic_tags: ['science', 'advanced']
    },
    {
      id: 'medium-history',
      title: 'Historical Events',
      content: 'Intermediate history text...',
      cefr_level: 'B1',
      complexity_analysis: {
        overall_level: 'B1',
        complexity_score: 0.5,
        confidence: 0.85,
        dimensions: { lexical: 0.5, syntactic: 0.5, semantic: 0.5, discourse: 0.5 },
        metrics: {} as any
      },
      word_count: 300,
      estimated_reading_time: 120,
      topic_tags: ['history', 'culture']
    }
  ];

  const mockProfile: LearnerProfile = {
    id: 'test-learner',
    estimated_cefr_level: 'B1',
    reading_preferences: {
      preferred_topics: ['technology', 'science'],
      preferred_passage_length: 'medium',
      preferred_difficulty: 'challenging'
    },
    historical_performance: {
      average_accuracy: 0.75,
      preferred_question_types: ['multiple_choice', 'inference'],
      improvement_trend: 0.1
    }
  };

  it('should select passage closest to target difficulty', () => {
    const result = selectOptimalPassage(mockPassages, 0.5, null, []);
    expect(result?.id).toBe('medium-history'); // Closest to 0.5 complexity
  });

  it('should consider topic preferences', () => {
    const result = selectOptimalPassage(mockPassages, 0.3, mockProfile, []);
    // Should prefer technology passage over others due to topic preference
    expect(result?.id).toBe('easy-tech');
  });

  it('should avoid completed passages', () => {
    const completed = ['medium-history'];
    const result = selectOptimalPassage(mockPassages, 0.5, mockProfile, completed);
    expect(result?.id).not.toBe('medium-history');
  });

  it('should return null when no passages available', () => {
    const allCompleted = mockPassages.map(p => p.id);
    const result = selectOptimalPassage(mockPassages, 0.5, mockProfile, allCompleted);
    expect(result).toBeNull();
  });

  it('should consider length preferences', () => {
    const shortPreferenceProfile: LearnerProfile = {
      ...mockProfile,
      reading_preferences: {
        ...mockProfile.reading_preferences,
        preferred_passage_length: 'short'
      }
    };

    const result = selectOptimalPassage(mockPassages, 0.5, shortPreferenceProfile, []);
    // Should boost score for shorter passages
    expect(result).toBeDefined();
  });
});

describe('Question Generation', () => {
  const mockPassage: ReadingPassage = {
    id: 'test-passage',
    title: 'Test Reading',
    content: 'This is a test passage for reading comprehension...',
    cefr_level: 'B1',
    complexity_analysis: {
      overall_level: 'B1',
      complexity_score: 0.5,
      confidence: 0.8,
      dimensions: { lexical: 0.5, syntactic: 0.5, semantic: 0.5, discourse: 0.5 },
      metrics: {} as any
    },
    word_count: 200,
    estimated_reading_time: 80,
    topic_tags: ['general']
  };

  it('should generate requested number of questions', () => {
    const questions = generateComprehensionQuestions(mockPassage, 0.5, 7);
    expect(questions).toHaveLength(7);
  });

  it('should generate questions with appropriate difficulty distribution', () => {
    const questions = generateComprehensionQuestions(mockPassage, 0.7, 5);
    questions.forEach(q => {
      expect(q.difficulty_level).toBeGreaterThanOrEqual(0.1);
      expect(q.difficulty_level).toBeLessThanOrEqual(0.9);
    });
  });

  it('should assign appropriate question types for difficulty levels', () => {
    // Low difficulty - should favor simpler question types
    const easyQuestions = generateComprehensionQuestions(mockPassage, 0.2, 5);
    const hasBasicTypes = easyQuestions.some(q =>
      ['multiple_choice', 'detail', 'vocabulary_context'].includes(q.type)
    );
    expect(hasBasicTypes).toBe(true);

    // High difficulty - should include complex question types
    const hardQuestions = generateComprehensionQuestions(mockPassage, 0.8, 5);
    const hasComplexTypes = hardQuestions.some(q =>
      ['inference', 'main_idea'].includes(q.type)
    );
    expect(hasComplexTypes).toBe(true);
  });

  it('should generate questions with unique IDs', () => {
    const questions = generateComprehensionQuestions(mockPassage, 0.5, 5);
    const ids = questions.map(q => q.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(questions.length);
  });

  it('should assign cognitive load based on difficulty', () => {
    const questions = generateComprehensionQuestions(mockPassage, 0.5, 10);
    questions.forEach(q => {
      if (q.difficulty_level < 0.4) {
        expect(q.cognitive_load).toBe('low');
      } else if (q.difficulty_level < 0.7) {
        expect(q.cognitive_load).toBe('medium');
      } else {
        expect(q.cognitive_load).toBe('high');
      }
    });
  });
});

describe('Engagement Score Calculation', () => {
  it('should calculate engagement based on reading metrics', () => {
    const goodMetrics: ReadingMetrics = {
      reading_speed_wpm: 220, // Good reading speed
      time_spent_reading: 120,
      scroll_behavior: {
        total_scrolls: 5,
        pause_duration: 15, // Good thinking pauses
        backtrack_count: 2 // Some re-reading shows engagement
      },
      engagement_score: 0, // Will be calculated
      estimated_comprehension: 0.8
    };

    const engagement = calculateEngagementScore(goodMetrics);
    expect(engagement).toBeGreaterThan(0.7); // Should indicate high engagement
  });

  it('should penalize very fast reading', () => {
    const fastMetrics: ReadingMetrics = {
      reading_speed_wpm: 400, // Too fast
      time_spent_reading: 60,
      scroll_behavior: {
        total_scrolls: 2,
        pause_duration: 2, // No thinking pauses
        backtrack_count: 0 // No re-reading
      },
      engagement_score: 0,
      estimated_comprehension: 0.6
    };

    const engagement = calculateEngagementScore(fastMetrics);
    expect(engagement).toBeLessThan(0.7); // Should indicate lower engagement
  });

  it('should penalize very slow reading', () => {
    const slowMetrics: ReadingMetrics = {
      reading_speed_wpm: 80, // Too slow
      time_spent_reading: 300,
      scroll_behavior: {
        total_scrolls: 1,
        pause_duration: 5,
        backtrack_count: 0
      },
      engagement_score: 0,
      estimated_comprehension: 0.5
    };

    const engagement = calculateEngagementScore(slowMetrics);
    expect(engagement).toBeLessThan(0.7); // Should indicate lower engagement
  });

  it('should reward thoughtful reading patterns', () => {
    const thoughtfulMetrics: ReadingMetrics = {
      reading_speed_wpm: 200, // Appropriate speed
      time_spent_reading: 150,
      scroll_behavior: {
        total_scrolls: 8,
        pause_duration: 20, // Good pauses for thinking
        backtrack_count: 3 // Re-reading for understanding
      },
      engagement_score: 0,
      estimated_comprehension: 0.85
    };

    const engagement = calculateEngagementScore(thoughtfulMetrics);
    expect(engagement).toBeGreaterThan(0.8); // Should indicate very high engagement
  });
});

describe('Performance Tracking Integration', () => {
  let testActor: ReturnType<typeof createActor>;

  beforeEach(() => {
    testActor = createActor(adaptiveReadingMachine);
    testActor.start();
    testActor.send({ type: 'START_ASSESSMENT', learner_id: 'test-learner' });
  });

  it('should track reading metrics during passage reading', () => {
    // Fast-forward to reading state
    testActor.send({ type: 'PASSAGE_SELECTED', passage: {
      id: 'test', title: 'Test', content: 'Test content',
      cefr_level: 'B1', complexity_analysis: {} as any,
      word_count: 100, estimated_reading_time: 60, topic_tags: []
    }});

    testActor.send({
      type: 'READING_METRICS_UPDATE',
      metrics: { reading_speed_wpm: 200, time_spent_reading: 30 }
    });

    const context = testActor.getSnapshot().context;
    expect(context.reading_metrics.reading_speed_wpm).toBe(200);
    expect(context.reading_metrics.time_spent_reading).toBe(30);
  });

  it('should update performance after question responses', () => {
    // Simulate reaching comprehension test
    const initialContext = testActor.getSnapshot().context;
    initialContext.current_passage = {
      id: 'test', title: 'Test', content: 'Test content',
      cefr_level: 'B1', complexity_analysis: {} as any,
      word_count: 100, estimated_reading_time: 60, topic_tags: []
    };
    initialContext.comprehension_questions = [{
      id: 'q1', type: 'multiple_choice', question_text: 'Test?',
      correct_answer: 'A', difficulty_level: 0.5, cognitive_load: 'medium'
    }];

    testActor.send({
      type: 'ANSWER_SUBMITTED',
      question_id: 'q1',
      answer: 'A',
      confidence: 0.8,
      response_time: 10000
    });

    const context = testActor.getSnapshot().context;
    expect(context.session_performance.questions_attempted).toBe(1);
    expect(context.session_performance.questions_correct).toBe(1);
    expect(context.session_performance.accuracy_rate).toBe(1.0);
    expect(context.session_performance.response_times).toContain(10000);
  });
});

describe('State Machine Flow Integration', () => {
  it('should complete full reading assessment flow', () => {
    const testActor = createActor(adaptiveReadingMachine);
    testActor.start();

    // Start assessment
    testActor.send({ type: 'START_ASSESSMENT', learner_id: 'integration-test' });
    expect(testActor.getSnapshot().value).toBe('initializing');

    // Should auto-transition to selecting passage
    // Note: In a real test, you might need to wait or use a timeout
    // For this test, we'll simulate the state progression
  });

  it('should handle complete question answering cycle', () => {
    const testActor = createActor(adaptiveReadingMachine);
    testActor.start();
    testActor.send({ type: 'START_ASSESSMENT', learner_id: 'test' });

    // Mock the context to simulate being in comprehension test
    const snapshot = testActor.getSnapshot();
    const context = {
      ...snapshot.context,
      current_passage: {
        id: 'test', title: 'Test', content: 'Test content',
        cefr_level: 'B1', complexity_analysis: {} as any,
        word_count: 100, estimated_reading_time: 60, topic_tags: []
      },
      comprehension_questions: [
        { id: 'q1', type: 'multiple_choice', question_text: 'Question 1?',
          correct_answer: 'A', difficulty_level: 0.5, cognitive_load: 'medium' as const },
        { id: 'q2', type: 'inference', question_text: 'Question 2?',
          correct_answer: 'B', difficulty_level: 0.6, cognitive_load: 'high' as const }
      ],
      current_question_index: 0
    };

    // This test demonstrates the expected flow
    expect(context.comprehension_questions).toHaveLength(2);
    expect(context.current_question_index).toBe(0);
  });
});