/**
 * Basic Tests for Adaptive Reading State Machine
 *
 * Focuses on core functionality validation and algorithm testing
 */

import { describe, it, expect, vi } from 'vitest';
import {
  calculateAdaptiveDifficulty,
  selectOptimalPassage,
  generateComprehensionQuestions,
  calculateEngagementScore,
  type ReadingPassage,
  type PerformanceData,
  type LearnerProfile,
  type ReadingMetrics
} from './adaptiveReadingMachine';
import { getTextComplexityEngine } from '../lib/textComplexityEngine';

describe('Adaptive Reading Core Functions', () => {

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
      expect(result).toBeLessThanOrEqual(0.9);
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
      expect(result).toBeGreaterThanOrEqual(0.1);
    });

    it('should respect difficulty bounds', () => {
      const extremePerformance: PerformanceData = {
        ...defaultPerformance,
        accuracy_rate: 0.95,
        average_response_time: 3000
      };

      // Test upper bound
      const upperResult = calculateAdaptiveDifficulty(0.85, extremePerformance, 1.0, [0.1, 0.9]);
      expect(upperResult).toBeLessThanOrEqual(0.9);

      // Test lower bound
      const poorPerformance: PerformanceData = {
        ...defaultPerformance,
        accuracy_rate: 0.2,
        average_response_time: 40000
      };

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
  });

  describe('Passage Selection Algorithm', () => {
    const mockPassages: ReadingPassage[] = [
      {
        id: 'easy-passage',
        title: 'Easy Reading',
        content: 'Simple text...',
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
        topic_tags: ['general']
      },
      {
        id: 'hard-passage',
        title: 'Advanced Reading',
        content: 'Complex text...',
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
        topic_tags: ['science']
      },
      {
        id: 'medium-passage',
        title: 'Intermediate Reading',
        content: 'Medium complexity text...',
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
        topic_tags: ['culture']
      }
    ];

    it('should select passage closest to target difficulty', () => {
      const result = selectOptimalPassage(mockPassages, 0.5, null, []);
      expect(result?.id).toBe('medium-passage');
    });

    it('should avoid completed passages', () => {
      const completed = ['medium-passage'];
      const result = selectOptimalPassage(mockPassages, 0.5, null, completed);
      expect(result?.id).not.toBe('medium-passage');
      expect(result).not.toBeNull();
    });

    it('should return null when no passages available', () => {
      const allCompleted = mockPassages.map(p => p.id);
      const result = selectOptimalPassage(mockPassages, 0.5, null, allCompleted);
      expect(result).toBeNull();
    });

    it('should consider learner preferences', () => {
      const mockProfile: LearnerProfile = {
        id: 'test-learner',
        estimated_cefr_level: 'B1',
        reading_preferences: {
          preferred_topics: ['science'],
          preferred_passage_length: 'long',
          preferred_difficulty: 'challenging'
        },
        historical_performance: {
          average_accuracy: 0.75,
          preferred_question_types: ['multiple_choice'],
          improvement_trend: 0.1
        }
      };

      const result = selectOptimalPassage(mockPassages, 0.7, mockProfile, []);
      // Should prefer science topic even if difficulty is not perfect match
      expect(result?.topic_tags).toContain('science');
    });
  });

  describe('Question Generation', () => {
    const mockPassage: ReadingPassage = {
      id: 'test-passage',
      title: 'Test Reading',
      content: 'This is a test passage for reading comprehension assessment.',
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

    it('should generate questions with appropriate types for difficulty', () => {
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

    it('should assign cognitive load based on difficulty', () => {
      const questions = generateComprehensionQuestions(mockPassage, 0.6, 10);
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

    it('should generate unique question IDs', () => {
      const questions = generateComprehensionQuestions(mockPassage, 0.5, 5);
      const ids = questions.map(q => q.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(questions.length);
    });
  });

  describe('Engagement Score Calculation', () => {
    it('should reward optimal reading speed', () => {
      const optimalMetrics: ReadingMetrics = {
        reading_speed_wpm: 220, // Good reading speed
        time_spent_reading: 120,
        scroll_behavior: {
          total_scrolls: 5,
          pause_duration: 15,
          backtrack_count: 2
        },
        engagement_score: 0,
        estimated_comprehension: 0.8
      };

      const engagement = calculateEngagementScore(optimalMetrics);
      expect(engagement).toBeGreaterThanOrEqual(0.7);
    });

    it('should penalize very fast reading', () => {
      const tooFastMetrics: ReadingMetrics = {
        reading_speed_wpm: 450, // Too fast
        time_spent_reading: 45,
        scroll_behavior: {
          total_scrolls: 2,
          pause_duration: 1,
          backtrack_count: 0
        },
        engagement_score: 0,
        estimated_comprehension: 0.6
      };

      const engagement = calculateEngagementScore(tooFastMetrics);
      expect(engagement).toBeLessThan(0.7);
    });

    it('should penalize very slow reading', () => {
      const tooSlowMetrics: ReadingMetrics = {
        reading_speed_wpm: 80, // Too slow
        time_spent_reading: 400,
        scroll_behavior: {
          total_scrolls: 1,
          pause_duration: 5,
          backtrack_count: 0
        },
        engagement_score: 0,
        estimated_comprehension: 0.5
      };

      const engagement = calculateEngagementScore(tooSlowMetrics);
      expect(engagement).toBeLessThan(0.7);
    });

    it('should reward thoughtful reading behaviors', () => {
      const thoughtfulMetrics: ReadingMetrics = {
        reading_speed_wpm: 200,
        time_spent_reading: 150,
        scroll_behavior: {
          total_scrolls: 8,
          pause_duration: 25, // Good pauses for thinking
          backtrack_count: 3 // Re-reading shows engagement
        },
        engagement_score: 0,
        estimated_comprehension: 0.85
      };

      const engagement = calculateEngagementScore(thoughtfulMetrics);
      expect(engagement).toBeGreaterThan(0.8);
    });

    it('should return score between 0 and 1', () => {
      const extremeMetrics: ReadingMetrics = {
        reading_speed_wpm: 1000, // Extreme values
        time_spent_reading: 1,
        scroll_behavior: {
          total_scrolls: 100,
          pause_duration: 1000,
          backtrack_count: 50
        },
        engagement_score: 0,
        estimated_comprehension: 1
      };

      const engagement = calculateEngagementScore(extremeMetrics);
      expect(engagement).toBeGreaterThanOrEqual(0);
      expect(engagement).toBeLessThanOrEqual(1);
    });
  });

  describe('Integration with Text Complexity Engine', () => {
    it('should use text complexity engine for passage analysis', () => {
      const engine = getTextComplexityEngine();
      const sampleText = "This is a simple test passage.";

      const analysis = engine.analyzeComplexity(sampleText);

      expect(analysis.overall_level).toMatch(/^[ABC][12]$/);
      expect(analysis.complexity_score).toBeGreaterThanOrEqual(0);
      expect(analysis.complexity_score).toBeLessThanOrEqual(1);
      expect(analysis.confidence).toBeGreaterThanOrEqual(0);
      expect(analysis.confidence).toBeLessThanOrEqual(1);
    });

    it('should provide suggestions for text modification', () => {
      const engine = getTextComplexityEngine();
      const complexText = "The ubiquitous proliferation of technological innovations has fundamentally transformed the contemporary educational paradigm.";

      const suggestions = engine.suggestModifications(complexText, 'A2');
      expect(suggestions).toBeInstanceOf(Array);

      // The text complexity engine should at least analyze correctly
      const analysis = engine.analyzeComplexity(complexText);
      expect(analysis.overall_level).toBeDefined();
      expect(analysis.complexity_score).toBeGreaterThanOrEqual(0);
      expect(analysis.complexity_score).toBeLessThanOrEqual(1);
    });
  });

  describe('Performance Bounds and Validation', () => {
    it('should handle edge cases in difficulty calculation', () => {
      // Test with zero questions
      const zeroQuestions: PerformanceData = {
        questions_attempted: 0,
        questions_correct: 0,
        accuracy_rate: 0,
        response_times: [],
        average_response_time: 0,
        difficulty_progression: [],
        confidence_scores: []
      };

      const result = calculateAdaptiveDifficulty(0.5, zeroQuestions, 0.7, [0.1, 0.9]);
      expect(result).toBe(0.5); // Should not change
    });

    it('should validate passage selection scoring', () => {
      const passages: ReadingPassage[] = [{
        id: 'test',
        title: 'Test',
        content: 'Test content',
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
        topic_tags: ['test']
      }];

      const result = selectOptimalPassage(passages, 0.5, null, []);
      expect(result).toBeDefined();
      expect(result?.id).toBe('test');
    });

    it('should generate valid question structures', () => {
      const passage: ReadingPassage = {
        id: 'valid-test',
        title: 'Valid Test',
        content: 'This is valid test content.',
        cefr_level: 'B2',
        complexity_analysis: {
          overall_level: 'B2',
          complexity_score: 0.6,
          confidence: 0.85,
          dimensions: { lexical: 0.6, syntactic: 0.6, semantic: 0.6, discourse: 0.6 },
          metrics: {} as any
        },
        word_count: 250,
        estimated_reading_time: 100,
        topic_tags: ['validation']
      };

      const questions = generateComprehensionQuestions(passage, 0.6, 3);

      questions.forEach(question => {
        expect(question.id).toBeDefined();
        expect(question.type).toBeDefined();
        expect(question.question_text).toBeDefined();
        expect(question.correct_answer).toBeDefined();
        expect(question.difficulty_level).toBeGreaterThanOrEqual(0);
        expect(question.difficulty_level).toBeLessThanOrEqual(1);
        expect(['low', 'medium', 'high']).toContain(question.cognitive_load);
      });
    });
  });
});