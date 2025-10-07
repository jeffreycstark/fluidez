/**
 * Comprehensive Test Suite for Question Generation System
 *
 * Tests all question types, CEFR levels, quality metrics, and performance requirements.
 * Ensures educational soundness and technical robustness.
 */

import { describe, it, expect, beforeEach, vi, beforeAll } from 'vitest';
import {
  QuestionGeneratorEngine,
  generateQuestions,
  generateQuestionsForPassage,
  assessQuestionQuality,
  type QuestionGenerationRequest,
  type Question,
  type QuestionType,
  type CEFRLevel,
  type GeneratedQuestionSet,
  QUESTION_TEMPLATES,
  CEFR_QUESTION_CHARACTERISTICS
} from '../questionGenerator';

// ===========================
// Test Data and Fixtures
// ===========================

const SAMPLE_PASSAGES: Record<CEFRLevel, string> = {
  A1: "Hello, my name is Maria. I am from Spain. I like to eat pizza and drink coffee. Today is a sunny day. I am going to the park with my friends. We will play football and have fun. Pizza is my favorite food. Coffee helps me wake up in the morning.",

  A2: "Last weekend, I went to the beach with my family. The weather was perfect for swimming and sunbathing. We built sandcastles and played volleyball on the sand. My sister brought her camera and took many beautiful photos. In the evening, we had a barbecue and watched the sunset together. It was one of the best days of our summer vacation.",

  B1: "Environmental protection has become increasingly important in recent years. Many countries are implementing new policies to reduce pollution and protect natural resources for future generations. Renewable energy sources like solar and wind power are becoming more popular alternatives to fossil fuels. Citizens can also contribute by recycling, using public transportation, and supporting eco-friendly products. These small actions can make a significant difference when adopted by millions of people worldwide.",

  B2: "The digital revolution has fundamentally transformed the way we communicate, work, and access information. Social media platforms have created new opportunities for global connectivity, but they have also raised concerns about privacy and misinformation. Organizations must carefully balance technological innovation with ethical considerations and regulatory compliance. As artificial intelligence becomes more sophisticated, society needs to address questions about automation's impact on employment and the importance of digital literacy in education.",

  C1: "Contemporary neuroscientific research demonstrates that multilingual individuals exhibit enhanced cognitive flexibility and superior executive function compared to their monolingual counterparts. This phenomenon, known as the bilingual advantage, manifests itself through improved attention control, working memory, and task-switching abilities. The neuroplasticity associated with language acquisition appears to create more efficient neural networks, potentially offering protection against age-related cognitive decline and neurodegenerative disorders.",

  C2: "The epistemological foundations of postmodern discourse reveal inherent contradictions in traditional paradigms of objective truth and empirical verification. Deconstructionist methodology challenges the stability of meaning through its systematic interrogation of binary oppositions and hierarchical structures embedded within Western philosophical traditions. This intellectual framework necessitates a fundamental reconceptualization of knowledge production, wherein the multiplicity of interpretive perspectives supersedes monolithic claims to universal validity."
};

const EXPECTED_QUESTION_COUNTS = {
  small: 3,
  medium: 5,
  large: 8
};

// ===========================
// Test Setup
// ===========================

describe('QuestionGeneratorEngine', () => {
  let engine: QuestionGeneratorEngine;

  beforeEach(() => {
    engine = new QuestionGeneratorEngine('comprehensive');
    vi.clearAllMocks();
  });

  // ===========================
  // Core Functionality Tests
  // ===========================

  describe('Question Generation', () => {
    it('should generate questions for all CEFR levels', async () => {
      const levels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

      for (const level of levels) {
        const request: QuestionGenerationRequest = {
          passage: SAMPLE_PASSAGES[level],
          target_level: level,
          question_count: 5,
          question_types: []
        };

        const result = await engine.generateQuestions(request);

        expect(result.questions).toHaveLength(5);
        expect(result.passage_analysis.overall_level).toBeDefined();
        expect(result.quality_metrics.average_quality).toBeGreaterThan(0.5);
      }
    }, { timeout: 10000 });

    it('should generate all supported question types', async () => {
      const questionTypes: QuestionType[] = [
        'multiple_choice',
        'cloze_grammar',
        'cloze_vocabulary',
        'inference_simple',
        'inference_complex',
        'vocabulary_meaning',
        'main_idea',
        'detail_comprehension',
        'author_purpose'
      ];

      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: questionTypes.length,
        question_types: questionTypes
      };

      const result = await engine.generateQuestions(request);

      expect(result.questions).toHaveLength(questionTypes.length);

      // Verify each type is generated
      const generatedTypes = result.questions.map(q => q.type);
      questionTypes.forEach(type => {
        expect(generatedTypes).toContain(type);
      });
    }, { timeout: 10000 });

    it('should respect question count limits', async () => {
      const testCounts = [1, 3, 5, 8, 10];

      for (const count of testCounts) {
        const request: QuestionGenerationRequest = {
          passage: SAMPLE_PASSAGES.B1,
          target_level: 'B1',
          question_count: count,
          question_types: []
        };

        const result = await engine.generateQuestions(request);
        expect(result.questions).toHaveLength(count);
      }
    });

    it('should generate appropriate questions for passage complexity', async () => {
      // Test with simple passage for A1
      const simpleRequest: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.A1,
        target_level: 'A1',
        question_count: 3,
        question_types: []
      };

      const simpleResult = await engine.generateQuestions(simpleRequest);

      simpleResult.questions.forEach(question => {
        expect(question.cognitive_load).toBeLessThanOrEqual(0.5);
        expect(['A1', 'A2'].includes(question.difficulty_level)).toBe(true);
      });

      // Test with complex passage for C2
      const complexRequest: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.C2,
        target_level: 'C2',
        question_count: 3,
        question_types: []
      };

      const complexResult = await engine.generateQuestions(complexRequest);

      complexResult.questions.forEach(question => {
        expect(question.cognitive_load).toBeGreaterThanOrEqual(0.6);
        expect(['C1', 'C2'].includes(question.difficulty_level)).toBe(true);
      });
    });
  });

  // ===========================
  // Question Type Specific Tests
  // ===========================

  describe('Multiple Choice Questions', () => {
    it('should generate valid multiple choice questions', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 1,
        question_types: ['multiple_choice']
      };

      const result = await engine.generateQuestions(request);
      const question = result.questions[0];

      expect(question.type).toBe('multiple_choice');
      expect(question.options).toBeDefined();
      expect(question.options!.length).toBeGreaterThanOrEqual(3);
      expect(question.correct_answer).toBeTypeOf('number');
      expect(question.correct_answer).toBeGreaterThanOrEqual(0);
      expect(question.correct_answer).toBeLessThan(question.options!.length);
    });

    it('should have plausible distractors', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: 3,
        question_types: ['multiple_choice']
      };

      const result = await engine.generateQuestions(request);

      result.questions.forEach(question => {
        expect(question.options).toBeDefined();
        expect(question.options!.length).toBeGreaterThanOrEqual(3);

        // All options should be meaningful (not empty or too short)
        question.options!.forEach(option => {
          expect(option.length).toBeGreaterThan(2);
          expect(option.trim()).toBeTruthy();
        });
      });
    });
  });

  describe('Cloze Questions', () => {
    it('should generate grammar-focused cloze questions', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.A2,
        target_level: 'A2',
        question_count: 2,
        question_types: ['cloze_grammar']
      };

      const result = await engine.generateQuestions(request);

      result.questions.forEach(question => {
        expect(question.type).toBe('cloze_grammar');
        expect(question.question_text).toContain('_____');
        expect(question.correct_answer).toBeTypeOf('string');
        expect(question.educational_objective).toContain('grammatical');
      });
    });

    it('should generate vocabulary-focused cloze questions', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: 2,
        question_types: ['cloze_vocabulary']
      };

      const result = await engine.generateQuestions(request);

      result.questions.forEach(question => {
        expect(question.type).toBe('cloze_vocabulary');
        expect(question.question_text).toContain('_____');
        expect(question.correct_answer).toBeTypeOf('string');
        expect(question.educational_objective).toContain('vocabulary');
      });
    });
  });

  describe('Inference Questions', () => {
    it('should generate simple inference questions for lower levels', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 2,
        question_types: ['inference_simple']
      };

      const result = await engine.generateQuestions(request);

      result.questions.forEach(question => {
        expect(question.type).toBe('inference_simple');
        expect(question.cognitive_load).toBeLessThanOrEqual(0.7);
        expect(question.educational_objective).toContain('inferential');
      });
    });

    it('should generate complex inference questions for higher levels', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.C1,
        target_level: 'C1',
        question_count: 2,
        question_types: ['inference_complex']
      };

      const result = await engine.generateQuestions(request);

      result.questions.forEach(question => {
        expect(question.type).toBe('inference_complex');
        expect(question.cognitive_load).toBeGreaterThanOrEqual(0.7);
        expect(question.educational_objective).toContain('inferential');
      });
    });
  });

  describe('Vocabulary Questions', () => {
    it('should generate vocabulary meaning questions', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: 2,
        question_types: ['vocabulary_meaning']
      };

      const result = await engine.generateQuestions(request);

      result.questions.forEach(question => {
        expect(question.type).toBe('vocabulary_meaning');
        expect(question.question_text).toMatch(/in this context.*most likely means/i);
        expect(question.passage_reference).toBeDefined();
      });
    });
  });

  // ===========================
  // CEFR Alignment Tests
  // ===========================

  describe('CEFR Level Alignment', () => {
    it('should align question difficulty with target CEFR level', async () => {
      const levels: CEFRLevel[] = ['A1', 'B1', 'C1'];

      for (const level of levels) {
        const request: QuestionGenerationRequest = {
          passage: SAMPLE_PASSAGES[level],
          target_level: level,
          question_count: 5,
          question_types: []
        };

        const result = await engine.generateQuestions(request);

        // Check difficulty alignment quality metric
        expect(result.quality_metrics.difficulty_alignment).toBeGreaterThan(0.7);

        // Verify cognitive load is appropriate for level
        const avgCognitiveLoad = result.questions.reduce((sum, q) => sum + q.cognitive_load, 0) / result.questions.length;
        const maxLoad = CEFR_QUESTION_CHARACTERISTICS[level].max_cognitive_load;

        expect(avgCognitiveLoad).toBeLessThanOrEqual(maxLoad);
      }
    });

    it('should use appropriate question types for each CEFR level', async () => {
      // A1 should focus on simple types
      const a1Request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.A1,
        target_level: 'A1',
        question_count: 5,
        question_types: []
      };

      const a1Result = await engine.generateQuestions(a1Request);
      const a1Types = a1Result.questions.map(q => q.type);

      // Should contain basic types
      const simpleTypes = ['multiple_choice', 'detail_comprehension', 'cloze_grammar'];
      const hasSimpleTypes = a1Types.some(type => simpleTypes.includes(type));
      expect(hasSimpleTypes).toBe(true);

      // Should not contain complex types
      const complexTypes = ['inference_complex', 'author_purpose'];
      const hasComplexTypes = a1Types.some(type => complexTypes.includes(type));
      expect(hasComplexTypes).toBe(false);

      // C2 should focus on advanced types
      const c2Request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.C2,
        target_level: 'C2',
        question_count: 5,
        question_types: []
      };

      const c2Result = await engine.generateQuestions(c2Request);
      const c2Types = c2Result.questions.map(q => q.type);

      // Should contain advanced types
      const advancedTypes = ['inference_complex', 'vocabulary_usage', 'author_purpose'];
      const hasAdvancedTypes = c2Types.some(type => advancedTypes.includes(type));
      expect(hasAdvancedTypes).toBe(true);
    });
  });

  // ===========================
  // Quality Assessment Tests
  // ===========================

  describe('Quality Metrics', () => {
    it('should calculate comprehensive quality metrics', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 5,
        question_types: []
      };

      const result = await engine.generateQuestions(request);
      const quality = result.quality_metrics;

      // All quality metrics should be between 0 and 1
      expect(quality.difficulty_alignment).toBeGreaterThanOrEqual(0);
      expect(quality.difficulty_alignment).toBeLessThanOrEqual(1);

      expect(quality.distractor_quality).toBeGreaterThanOrEqual(0);
      expect(quality.distractor_quality).toBeLessThanOrEqual(1);

      expect(quality.educational_value).toBeGreaterThanOrEqual(0);
      expect(quality.educational_value).toBeLessThanOrEqual(1);

      expect(quality.linguistic_accuracy).toBeGreaterThanOrEqual(0);
      expect(quality.linguistic_accuracy).toBeLessThanOrEqual(1);

      expect(quality.cognitive_load_balance).toBeGreaterThanOrEqual(0);
      expect(quality.cognitive_load_balance).toBeLessThanOrEqual(1);

      expect(quality.coverage_completeness).toBeGreaterThanOrEqual(0);
      expect(quality.coverage_completeness).toBeLessThanOrEqual(1);

      // Average should be calculated correctly
      const expectedAverage = (
        quality.difficulty_alignment +
        quality.distractor_quality +
        quality.educational_value +
        quality.linguistic_accuracy +
        quality.cognitive_load_balance +
        quality.coverage_completeness
      ) / 6;

      expect(Math.abs(quality.average_quality - expectedAverage)).toBeLessThan(0.01);
    });

    it('should maintain high quality scores for well-matched passages and levels', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: 5,
        question_types: ['multiple_choice', 'vocabulary_meaning', 'inference_simple']
      };

      const result = await engine.generateQuestions(request);

      // Well-matched request should have high overall quality
      expect(result.quality_metrics.average_quality).toBeGreaterThan(0.6);
      expect(result.quality_metrics.difficulty_alignment).toBeGreaterThan(0.7);
      expect(result.quality_metrics.educational_value).toBeGreaterThan(0.6);
    });

    it('should detect quality issues with mismatched levels', async () => {
      // Use C2 passage with A1 target level (significant mismatch)
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.C2,
        target_level: 'A1',
        question_count: 3,
        question_types: []
      };

      const result = await engine.generateQuestions(request);

      // Quality should be lower due to mismatch, but system should still function
      expect(result.quality_metrics.average_quality).toBeGreaterThan(0.3);
      expect(result.questions).toHaveLength(3);
    });
  });

  // ===========================
  // Performance Tests
  // ===========================

  describe('Performance Requirements', () => {
    it('should generate questions within 2 seconds for small sets', async () => {
      const startTime = Date.now();

      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 5,
        question_types: []
      };

      const result = await engine.generateQuestions(request);
      const endTime = Date.now();
      const processingTime = endTime - startTime;

      expect(processingTime).toBeLessThan(2000);
      expect(result.questions).toHaveLength(5);
      expect(result.generation_metadata.processing_time_ms).toBeLessThan(2000);
    });

    it('should handle batch generation efficiently', async () => {
      const requests: QuestionGenerationRequest[] = [
        {
          passage: SAMPLE_PASSAGES.A2,
          target_level: 'A2',
          question_count: 3,
          question_types: []
        },
        {
          passage: SAMPLE_PASSAGES.B1,
          target_level: 'B1',
          question_count: 3,
          question_types: []
        },
        {
          passage: SAMPLE_PASSAGES.B2,
          target_level: 'B2',
          question_count: 3,
          question_types: []
        }
      ];

      const startTime = Date.now();
      const results = await engine.generateBatchQuestions(requests);
      const processingTime = Date.now() - startTime;

      expect(results).toHaveLength(3);
      expect(processingTime).toBeLessThan(6000); // Should be faster than sequential

      results.forEach((result, index) => {
        expect(result.questions).toHaveLength(3);
        expect(result.passage_analysis.overall_level).toBeDefined();
      });
    });

    it('should utilize caching for repeated requests', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 3,
        question_types: ['multiple_choice']
      };

      // First request
      const startTime1 = Date.now();
      const result1 = await engine.generateQuestions(request);
      const time1 = Date.now() - startTime1;

      // Second identical request (should be cached)
      const startTime2 = Date.now();
      const result2 = await engine.generateQuestions(request);
      const time2 = Date.now() - startTime2;

      expect(result2.questions).toHaveLength(3);
      // Cache should make second request faster
      expect(time2).toBeLessThanOrEqual(time1);

      // Results should be equivalent
      expect(result2.questions[0].type).toBe(result1.questions[0].type);
    });
  });

  // ===========================
  // Edge Cases and Error Handling
  // ===========================

  describe('Edge Cases', () => {
    it('should handle very short passages gracefully', async () => {
      const shortPassage = "This is short.";

      await expect(async () => {
        const request: QuestionGenerationRequest = {
          passage: shortPassage,
          target_level: 'A1',
          question_count: 3,
          question_types: []
        };
        await engine.generateQuestions(request);
      }).rejects.toThrow(/too short/i);
    });

    it('should handle empty passages', async () => {
      await expect(async () => {
        const request: QuestionGenerationRequest = {
          passage: "",
          target_level: 'B1',
          question_count: 3,
          question_types: []
        };
        await engine.generateQuestions(request);
      }).rejects.toThrow();
    });

    it('should handle excessive question counts', async () => {
      await expect(async () => {
        const request: QuestionGenerationRequest = {
          passage: SAMPLE_PASSAGES.B1,
          target_level: 'B1',
          question_count: 25,
          question_types: []
        };
        await engine.generateQuestions(request);
      }).rejects.toThrow(/too high/i);
    });

    it('should handle invalid question types gracefully', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 3,
        question_types: ['invalid_type' as QuestionType]
      };

      const result = await engine.generateQuestions(request);

      // Should still generate questions, just filtering out invalid types
      expect(result.questions.length).toBeGreaterThan(0);
    });

    it('should provide meaningful passage references', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: 3,
        question_types: ['multiple_choice', 'vocabulary_meaning']
      };

      const result = await engine.generateQuestions(request);

      result.questions.forEach(question => {
        if (question.passage_reference) {
          expect(question.passage_reference.start_index).toBeGreaterThanOrEqual(0);
          expect(question.passage_reference.end_index).toBeGreaterThan(question.passage_reference.start_index);
          expect(question.passage_reference.target_text).toBeTruthy();
          expect(question.passage_reference.target_text.length).toBeGreaterThan(0);
        }
      });
    });
  });

  // ===========================
  // Integration Tests
  // ===========================

  describe('Integration with Text Complexity Engine', () => {
    it('should use passage analysis for question generation', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.C1,
        target_level: 'C1',
        question_count: 5,
        question_types: []
      };

      const result = await engine.generateQuestions(request);

      // Passage analysis should be present and meaningful
      expect(result.passage_analysis).toBeDefined();
      expect(result.passage_analysis.overall_level).toBeDefined();
      expect(result.passage_analysis.complexity_score).toBeGreaterThan(0);
      expect(result.passage_analysis.dimensions).toBeDefined();

      // Questions should reflect passage complexity
      if (result.passage_analysis.overall_level === 'C1' || result.passage_analysis.overall_level === 'C2') {
        const avgCognitiveLoad = result.questions.reduce((sum, q) => sum + q.cognitive_load, 0) / result.questions.length;
        expect(avgCognitiveLoad).toBeGreaterThan(0.6);
      }
    });
  });

  describe('Time Estimation', () => {
    it('should provide realistic time estimates', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: 8,
        question_types: []
      };

      const result = await engine.generateQuestions(request);

      // Time estimate should be reasonable (not 0, not excessive)
      expect(result.estimated_time_minutes).toBeGreaterThan(0);
      expect(result.estimated_time_minutes).toBeLessThan(30);

      // More questions should generally take more time
      const smallRequest: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B2,
        target_level: 'B2',
        question_count: 3,
        question_types: []
      };

      const smallResult = await engine.generateQuestions(smallRequest);
      expect(result.estimated_time_minutes).toBeGreaterThanOrEqual(smallResult.estimated_time_minutes);
    });

    it('should account for question complexity in time estimates', async () => {
      const simpleRequest: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.A2,
        target_level: 'A2',
        question_count: 5,
        question_types: ['multiple_choice', 'detail_comprehension']
      };

      const complexRequest: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.C1,
        target_level: 'C1',
        question_count: 5,
        question_types: ['inference_complex', 'author_purpose']
      };

      const simpleResult = await engine.generateQuestions(simpleRequest);
      const complexResult = await engine.generateQuestions(complexRequest);

      // Complex questions should take more time
      expect(complexResult.estimated_time_minutes).toBeGreaterThan(simpleResult.estimated_time_minutes);
    });
  });

  // ===========================
  // Utility Function Tests
  // ===========================

  describe('Utility Functions', () => {
    it('should provide performance statistics', () => {
      const stats = engine.getPerformanceStats();

      expect(stats).toHaveProperty('cache_size');
      expect(stats).toHaveProperty('analysis_cache_size');
      expect(stats).toHaveProperty('performance_mode');

      expect(typeof stats.cache_size).toBe('number');
      expect(typeof stats.analysis_cache_size).toBe('number');
      expect(stats.performance_mode).toBe('comprehensive');
    });

    it('should clear cache when requested', async () => {
      // Generate some questions to populate cache
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 3,
        question_types: []
      };

      await engine.generateQuestions(request);

      let stats = engine.getPerformanceStats();
      expect(stats.cache_size).toBeGreaterThan(0);

      engine.clearCache();

      stats = engine.getPerformanceStats();
      expect(stats.cache_size).toBe(0);
      expect(stats.analysis_cache_size).toBe(0);
    });
  });
});

// ===========================
// Helper Function Tests
// ===========================

describe('Helper Functions', () => {
  describe('generateQuestions', () => {
    it('should generate questions using the main function', async () => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 3,
        question_types: []
      };

      const result = await generateQuestions(request);

      expect(result).toBeDefined();
      expect(result.questions).toHaveLength(3);
      expect(result.quality_metrics).toBeDefined();
      expect(result.generation_metadata).toBeDefined();
    });
  });

  describe('generateQuestionsForPassage', () => {
    it('should generate questions with default configuration', async () => {
      const result = await generateQuestionsForPassage(
        SAMPLE_PASSAGES.B2,
        'B2',
        4
      );

      expect(result).toBeDefined();
      expect(result.questions).toHaveLength(4);
      expect(result.passage_analysis.overall_level).toBeDefined();
    });

    it('should use default question count when not specified', async () => {
      const result = await generateQuestionsForPassage(
        SAMPLE_PASSAGES.A1,
        'A1'
      );

      expect(result).toBeDefined();
      expect(result.questions).toHaveLength(5); // Default count
    });
  });

  describe('assessQuestionQuality', () => {
    it('should assess quality of provided questions', async () => {
      // Create sample questions
      const questions: Question[] = [
        {
          id: 'test_1',
          type: 'multiple_choice',
          difficulty_level: 'B1',
          question_text: 'What is the main topic?',
          options: ['Topic A', 'Topic B', 'Topic C', 'Topic D'],
          correct_answer: 0,
          cognitive_load: 0.5,
          educational_objective: 'Test comprehension'
        },
        {
          id: 'test_2',
          type: 'vocabulary_meaning',
          difficulty_level: 'B1',
          question_text: 'What does "significant" mean?',
          correct_answer: 'important',
          cognitive_load: 0.4,
          educational_objective: 'Test vocabulary'
        }
      ];

      const quality = await assessQuestionQuality(
        questions,
        SAMPLE_PASSAGES.B1,
        'B1'
      );

      expect(quality).toBeDefined();
      expect(quality.average_quality).toBeGreaterThan(0);
      expect(quality.difficulty_alignment).toBeGreaterThan(0);
      expect(quality.educational_value).toBeGreaterThan(0);
    });
  });
});

// ===========================
// Educational Validation Tests
// ===========================

describe('Educational Validation', () => {
  let engine: QuestionGeneratorEngine;

  beforeEach(() => {
    engine = new QuestionGeneratorEngine('comprehensive');
  });

  it('should generate educationally sound questions', async () => {
    const request: QuestionGenerationRequest = {
      passage: SAMPLE_PASSAGES.B2,
      target_level: 'B2',
      question_count: 6,
      question_types: []
    };

    const result = await engine.generateQuestions(request);

    // Educational soundness checks
    result.questions.forEach(question => {
      // Questions should have clear educational objectives
      expect(question.educational_objective).toBeTruthy();
      expect(question.educational_objective.length).toBeGreaterThan(10);

      // Questions should be properly formed
      expect(question.question_text).toBeTruthy();
      expect(question.question_text.length).toBeGreaterThan(5);

      // Cognitive load should be appropriate
      expect(question.cognitive_load).toBeGreaterThan(0);
      expect(question.cognitive_load).toBeLessThanOrEqual(1);

      // Questions should have meaningful answers
      expect(question.correct_answer).toBeDefined();

      if (question.type === 'multiple_choice') {
        expect(question.options).toBeDefined();
        expect(question.options!.length).toBeGreaterThanOrEqual(3);
        expect(typeof question.correct_answer).toBe('number');
        expect(question.correct_answer).toBeLessThan(question.options!.length);
      }
    });

    // Overall educational value should be high
    expect(result.quality_metrics.educational_value).toBeGreaterThan(0.6);
  });

  it('should progress difficulty appropriately within question set', async () => {
    const request: QuestionGenerationRequest = {
      passage: SAMPLE_PASSAGES.B2,
      target_level: 'B2',
      question_count: 6,
      question_types: []
    };

    const result = await engine.generateQuestions(request);

    // Questions should have varied cognitive loads for proper progression
    const cognitiveLoads = result.questions.map(q => q.cognitive_load);
    const minLoad = Math.min(...cognitiveLoads);
    const maxLoad = Math.max(...cognitiveLoads);

    expect(maxLoad - minLoad).toBeGreaterThan(0.1); // Should have some variation

    // First few questions should generally be easier than later ones
    const firstHalf = result.questions.slice(0, 3);
    const secondHalf = result.questions.slice(3);

    const avgFirstHalf = firstHalf.reduce((sum, q) => sum + q.cognitive_load, 0) / firstHalf.length;
    const avgSecondHalf = secondHalf.reduce((sum, q) => sum + q.cognitive_load, 0) / secondHalf.length;

    // Allow some flexibility, but generally later questions should be harder
    expect(avgSecondHalf - avgFirstHalf).toBeGreaterThanOrEqual(-0.1);
  });
});

// ===========================
// Stress Tests
// ===========================

describe('Stress Tests', () => {
  let engine: QuestionGeneratorEngine;

  beforeEach(() => {
    engine = new QuestionGeneratorEngine('comprehensive');
  });

  it('should handle multiple concurrent generation requests', async () => {
    const promises = Array.from({ length: 5 }, (_, i) => {
      const request: QuestionGenerationRequest = {
        passage: SAMPLE_PASSAGES.B1,
        target_level: 'B1',
        question_count: 3,
        question_types: []
      };
      return engine.generateQuestions(request);
    });

    const results = await Promise.all(promises);

    // All requests should complete successfully
    expect(results).toHaveLength(5);
    results.forEach(result => {
      expect(result.questions).toHaveLength(3);
      expect(result.quality_metrics.average_quality).toBeGreaterThan(0.5);
    });
  });

  it('should maintain quality under high load', async () => {
    const request: QuestionGenerationRequest = {
      passage: SAMPLE_PASSAGES.B2,
      target_level: 'B2',
      question_count: 8,
      question_types: []
    };

    // Generate multiple large question sets
    const results = await Promise.all([
      engine.generateQuestions(request),
      engine.generateQuestions(request),
      engine.generateQuestions(request)
    ]);

    results.forEach(result => {
      expect(result.questions).toHaveLength(8);
      expect(result.quality_metrics.average_quality).toBeGreaterThan(0.6);
      expect(result.generation_metadata.processing_time_ms).toBeLessThan(5000);
    });
  });
});

// ===========================
// Configuration Tests
// ===========================

describe('Question Template Configuration', () => {
  it('should have valid configuration for all question types', () => {
    Object.entries(QUESTION_TEMPLATES).forEach(([type, template]) => {
      expect(template.type).toBe(type);
      expect(template.cefr_levels).toBeDefined();
      expect(template.cefr_levels.length).toBeGreaterThan(0);
      expect(template.template).toBeTruthy();
      expect(template.cognitive_load).toBeGreaterThan(0);
      expect(template.cognitive_load).toBeLessThanOrEqual(1);
      expect(template.educational_objective).toBeTruthy();
      expect(template.generation_strategy).toBeTruthy();
    });
  });

  it('should have valid CEFR characteristics configuration', () => {
    const levels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

    levels.forEach(level => {
      const characteristics = CEFR_QUESTION_CHARACTERISTICS[level];

      expect(characteristics).toBeDefined();
      expect(characteristics.preferred_types).toBeDefined();
      expect(characteristics.preferred_types.length).toBeGreaterThan(0);
      expect(characteristics.max_cognitive_load).toBeGreaterThan(0);
      expect(characteristics.max_cognitive_load).toBeLessThanOrEqual(1);
      expect(characteristics.vocabulary_complexity).toBeGreaterThanOrEqual(0);
      expect(characteristics.vocabulary_complexity).toBeLessThanOrEqual(1);
    });

    // Difficulty should generally increase with level
    expect(CEFR_QUESTION_CHARACTERISTICS.A1.max_cognitive_load)
      .toBeLessThan(CEFR_QUESTION_CHARACTERISTICS.C2.max_cognitive_load);

    expect(CEFR_QUESTION_CHARACTERISTICS.A1.vocabulary_complexity)
      .toBeLessThan(CEFR_QUESTION_CHARACTERISTICS.C2.vocabulary_complexity);
  });
});