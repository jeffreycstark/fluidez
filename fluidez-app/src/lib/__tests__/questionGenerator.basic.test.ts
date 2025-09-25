/**
 * Basic Test for Question Generation System
 * Quick validation of core functionality
 */

import { describe, it, expect } from 'vitest';
import { generateQuestionsForPassage, type CEFRLevel } from '../questionGenerator';

const SAMPLE_PASSAGE = "Environmental protection has become increasingly important in recent years. Many countries are implementing new policies to reduce pollution and protect natural resources for future generations. Renewable energy sources like solar and wind power are becoming more popular alternatives to fossil fuels. Citizens can also contribute by recycling, using public transportation, and supporting eco-friendly products.";

describe('Question Generator - Basic Tests', () => {
  it('should generate questions successfully', async () => {
    const result = await generateQuestionsForPassage(
      SAMPLE_PASSAGE,
      'B1' as CEFRLevel,
      3
    );

    expect(result).toBeDefined();
    expect(result.questions).toBeDefined();
    expect(result.questions.length).toBe(3);
    expect(result.passage_analysis).toBeDefined();
    expect(result.quality_metrics).toBeDefined();
    expect(result.generation_metadata).toBeDefined();
  });

  it('should create valid question structures', async () => {
    const result = await generateQuestionsForPassage(
      SAMPLE_PASSAGE,
      'B1' as CEFRLevel,
      2
    );

    result.questions.forEach(question => {
      expect(question.id).toBeDefined();
      expect(question.type).toBeDefined();
      expect(question.difficulty_level).toBeDefined();
      expect(question.question_text).toBeDefined();
      expect(question.correct_answer).toBeDefined();
      expect(question.cognitive_load).toBeGreaterThan(0);
      expect(question.cognitive_load).toBeLessThanOrEqual(1);
      expect(question.educational_objective).toBeDefined();
    });
  });

  it('should handle different CEFR levels', async () => {
    const levels: CEFRLevel[] = ['A1', 'B1', 'C1'];

    for (const level of levels) {
      const result = await generateQuestionsForPassage(
        SAMPLE_PASSAGE,
        level,
        2
      );

      expect(result.questions).toHaveLength(2);
      expect(result.quality_metrics.average_quality).toBeGreaterThan(0);
    }
  });
});