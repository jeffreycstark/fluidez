/**
 * Debug Test for Question Generation System
 */

import { describe, it, expect } from 'vitest';
import { QuestionGeneratorEngine, type QuestionGenerationRequest } from '../questionGenerator';

const SAMPLE_PASSAGE = "Hello, my name is Maria. I am from Spain. I like to eat pizza and drink coffee. Today is a sunny day. I am going to the park with my friends.";

describe('Question Generator - Debug', () => {
  it('should debug question generation process', async () => {
    const engine = new QuestionGeneratorEngine('comprehensive');

    const request: QuestionGenerationRequest = {
      passage: SAMPLE_PASSAGE,
      target_level: 'A1',
      question_count: 2,
      question_types: ['multiple_choice']
    };

    console.log('Request:', request);

    try {
      const result = await engine.generateQuestions(request);
      console.log('Result questions count:', result.questions.length);
      console.log('Questions:', result.questions);
      console.log('Quality metrics:', result.quality_metrics);

      expect(result).toBeDefined();
    } catch (error) {
      console.error('Generation error:', error);
      throw error;
    }
  });

  it('should validate request processing', async () => {
    const engine = new QuestionGeneratorEngine('comprehensive');

    // Test with minimal passage
    const request: QuestionGenerationRequest = {
      passage: "This is a short test passage for debugging the question generation system. It contains enough text to be processed.",
      target_level: 'A1',
      question_count: 1,
      question_types: []
    };

    const result = await engine.generateQuestions(request);

    console.log('Minimal test result:', {
      questionsCount: result.questions.length,
      hasAnalysis: !!result.passage_analysis,
      hasQualityMetrics: !!result.quality_metrics
    });

    expect(result).toBeDefined();
    expect(result.passage_analysis).toBeDefined();
  });
});