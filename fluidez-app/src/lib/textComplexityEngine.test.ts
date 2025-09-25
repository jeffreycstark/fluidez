/**
 * Comprehensive Test Suite for Text Complexity Engine
 * Validates CEFR-aligned analysis with authentic language samples
 */

import { describe, test, expect, beforeEach } from 'vitest';
import {
  TextComplexityEngine,
  analyzeTextComplexity,
  getCEFRLevel,
  analyzeMultipleTexts,
  type CEFRLevel,
  type TextComplexity,
  CEFR_CHARACTERISTICS
} from './textComplexityEngine';

describe('TextComplexityEngine', () => {
  let engine: TextComplexityEngine;

  beforeEach(() => {
    engine = new TextComplexityEngine();
  });

  // ===========================
  // CEFR Level Validation Tests
  // ===========================

  describe('CEFR Level Classification', () => {
    test('A1 Level - Basic everyday expressions', () => {
      const a1Text = "Hello, my name is John. I am twenty years old. I live in London with my family. I like pizza and ice cream. My favorite color is blue. I go to work by bus every day.";

      const result = engine.analyzeComplexity(a1Text);

      expect(result.overall_level).toBe('A1');
      expect(result.confidence).toBeGreaterThan(0.6);
      expect(result.complexity_score).toBeLessThan(0.3);
      expect(result.dimensions.lexical).toBeLessThan(0.4);
      expect(result.dimensions.syntactic).toBeLessThan(0.4);
    });

    test('A2 Level - Familiar matters and immediate needs', () => {
      const a2Text = "Last weekend, I went shopping with my sister. We bought some clothes and had lunch at a nice restaurant. The weather was beautiful, so we decided to walk in the park. There were many people playing football and having picnics. We enjoyed our day very much.";

      const result = engine.analyzeComplexity(a2Text);

      expect(['A1', 'A2', 'B1']).toContain(result.overall_level);
      expect(result.complexity_score).toBeBetween(0.1, 0.4);
      expect(result.dimensions.lexical).toBeBetween(0.1, 0.5);
    });

    test('B1 Level - Main points on familiar matters', () => {
      const b1Text = "Environmental protection has become increasingly important in recent years. Many countries are implementing new policies to reduce pollution and protect natural resources. Although these measures require significant investment, they are essential for future generations. People should also take responsibility by recycling and using public transport more frequently.";

      const result = engine.analyzeComplexity(b1Text);

      expect(['A2', 'B1', 'B2']).toContain(result.overall_level);
      expect(result.complexity_score).toBeBetween(0.2, 0.6);
      expect(result.dimensions.lexical).toBeBetween(0.3, 0.7);
      expect(result.dimensions.syntactic).toBeBetween(0.2, 0.6);
    });

    test('B2 Level - Complex texts on concrete and abstract topics', () => {
      const b2Text = "The digital revolution has fundamentally transformed the way we communicate, work, and access information. While technology offers unprecedented opportunities for collaboration and innovation, it also presents significant challenges related to privacy, security, and social inequality. Organizations must carefully balance the benefits of digital transformation with the need to protect stakeholders and maintain ethical standards.";

      const result = engine.analyzeComplexity(b2Text);

      expect(['B1', 'B2', 'C1']).toContain(result.overall_level);
      expect(result.complexity_score).toBeBetween(0.4, 0.8);
      expect(result.dimensions.lexical).toBeBetween(0.5, 0.8);
      expect(result.dimensions.semantic).toBeBetween(0.4, 0.8);
    });

    test('C1 Level - Wide range of demanding texts', () => {
      const c1Text = "Contemporary discourse surrounding artificial intelligence encompasses a multifaceted analysis of technological capabilities, ethical implications, and societal ramifications. The paradigmatic shift toward automated decision-making systems necessitates comprehensive frameworks for governance and accountability. Stakeholders must navigate the inherent tension between innovation and regulation while ensuring that technological advancement serves the broader public interest rather than exacerbating existing disparities.";

      const result = engine.analyzeComplexity(c1Text);

      expect(['B2', 'C1', 'C2']).toContain(result.overall_level);
      expect(result.complexity_score).toBeBetween(0.6, 0.9);
      expect(result.dimensions.lexical).toBeBetween(0.7, 1.0);
      expect(result.dimensions.semantic).toBeBetween(0.6, 1.0);
    });

    test('C2 Level - Virtually everything with ease', () => {
      const c2Text = "The quintessential conundrum permeating postmodern epistemological discourse lies in the inexorable tension between empirical verifiability and phenomenological authenticity. This dichotomy manifests itself most conspicuously in the realm of consciousness studies, where reductive physicalism confronts the irreducible qualia of subjective experience. The implications of this philosophical impasse reverberate throughout contemporary neuroscience, challenging conventional paradigms and necessitating a more nuanced understanding of the mind-body problem.";

      const result = engine.analyzeComplexity(c2Text);

      expect(['C1', 'C2']).toContain(result.overall_level);
      expect(result.complexity_score).toBeGreaterThan(0.7);
      expect(result.dimensions.lexical).toBeGreaterThan(0.8);
      expect(result.dimensions.semantic).toBeGreaterThan(0.8);
    });
  });

  // ===========================
  // Dimension-Specific Tests
  // ===========================

  describe('Lexical Complexity Analysis', () => {
    test('High vocabulary difficulty detection', () => {
      const text = "The protagonist's perspicacious observations revealed the antagonist's surreptitious machinations.";
      const result = engine.analyzeComplexity(text);

      expect(result.dimensions.lexical).toBeGreaterThan(0.7);
      expect(result.metrics.vocabulary_difficulty).toBeGreaterThan(0.6);
    });

    test('Academic vocabulary detection', () => {
      const text = "The research methodology involves systematic analysis of quantitative data to establish significant correlations between variables.";
      const result = engine.analyzeComplexity(text);

      expect(result.metrics.academic_word_ratio).toBeGreaterThan(0.2);
      expect(result.dimensions.lexical).toBeGreaterThan(0.5);
    });

    test('Simple vocabulary recognition', () => {
      const text = "The cat sat on the mat. The dog ran in the park. The sun is hot today.";
      const result = engine.analyzeComplexity(text);

      expect(result.dimensions.lexical).toBeLessThan(0.3);
      expect(result.metrics.vocabulary_difficulty).toBeLessThan(0.3);
    });
  });

  describe('Syntactic Complexity Analysis', () => {
    test('Complex sentence structure detection', () => {
      const text = "Although the weather was terrible, and despite the fact that we had forgotten our umbrellas, we decided to continue our journey because we knew that our friends were waiting for us at the destination that we had agreed upon earlier.";
      const result = engine.analyzeComplexity(text);

      expect(result.dimensions.syntactic).toBeGreaterThan(0.6);
      expect(result.metrics.average_sentence_length).toBeGreaterThan(25);
      expect(result.metrics.clause_density).toBeGreaterThan(0.3);
    });

    test('Simple sentence structure recognition', () => {
      const text = "I like apples. She reads books. They play games.";
      const result = engine.analyzeComplexity(text);

      expect(result.dimensions.syntactic).toBeLessThan(0.4);
      expect(result.metrics.average_sentence_length).toBeLessThan(10);
    });

    test('Passive voice detection', () => {
      const text = "The experiment was conducted by the researchers. The results were analyzed carefully. The conclusions were drawn based on the evidence.";
      const result = engine.analyzeComplexity(text);

      expect(result.metrics.passive_voice_ratio).toBeGreaterThan(0.5);
    });
  });

  describe('Semantic Complexity Analysis', () => {
    test('Abstract concept detection', () => {
      const text = "The concept of justice requires careful consideration of ethical principles, moral values, and philosophical frameworks that define our understanding of fairness and equality.";
      const result = engine.analyzeComplexity(text);

      expect(result.dimensions.semantic).toBeGreaterThan(0.5);
      expect(result.metrics.abstract_concept_ratio).toBeGreaterThan(0.1);
    });

    test('Inference requirement detection', () => {
      const text = "The data suggests that the hypothesis is correct. This implies that our assumption was valid. Therefore, we can conclude that the theory holds true.";
      const result = engine.analyzeComplexity(text);

      expect(result.metrics.inference_requirement).toBeGreaterThan(0.2);
    });

    test('Concrete content recognition', () => {
      const text = "The red car stopped at the traffic light. A man got out and walked to the shop. He bought bread and milk.";
      const result = engine.analyzeComplexity(text);

      expect(result.dimensions.semantic).toBeLessThan(0.5);
      expect(result.metrics.abstract_concept_ratio).toBeLessThan(0.1);
    });
  });

  describe('Discourse Complexity Analysis', () => {
    test('Advanced discourse markers detection', () => {
      const text = "Furthermore, the evidence suggests that the phenomenon is widespread. Nevertheless, critics argue that the methodology is flawed. Consequently, additional research is needed to validate these findings.";
      const result = engine.analyzeComplexity(text);

      expect(result.dimensions.discourse).toBeGreaterThan(0.5);
      expect(result.metrics.discourse_marker_density).toBeGreaterThan(0.05);
    });

    test('Cohesion analysis', () => {
      const text = "John went to the store. He bought some groceries. These included bread, milk, and eggs. They were all fresh and reasonably priced.";
      const result = engine.analyzeComplexity(text);

      expect(result.metrics.cohesion_score).toBeGreaterThan(0.1);
    });
  });

  // ===========================
  // Performance and Edge Cases
  // ===========================

  describe('Performance and Edge Cases', () => {
    test('Empty text handling', () => {
      const result = engine.analyzeComplexity('');

      expect(result.overall_level).toBe('A1');
      expect(result.complexity_score).toBe(0);
      expect(result.confidence).toBeLessThan(0.8);
    });

    test('Very short text handling', () => {
      const result = engine.analyzeComplexity('Hello.');

      expect(result.overall_level).toBe('A1');
      expect(result.complexity_score).toBeLessThan(0.2);
    });

    test('Very long text performance', () => {
      const longText = "The quick brown fox jumps over the lazy dog. ".repeat(1000);
      const startTime = performance.now();
      const result = engine.analyzeComplexity(longText);
      const endTime = performance.now();

      expect(endTime - startTime).toBeLessThan(500); // Should complete within 500ms
      expect(result.overall_level).toBeOneOf(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    });

    test('Special characters and numbers handling', () => {
      const text = "The temperature is 25°C (77°F). It's 3:30 PM on 12/25/2023. Email: test@example.com";
      const result = engine.analyzeComplexity(text);

      expect(result).toBeDefined();
      expect(result.overall_level).toBeOneOf(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    });

    test('Caching functionality', () => {
      const text = "This is a test sentence for caching.";

      const result1 = engine.analyzeComplexity(text);
      const result2 = engine.analyzeComplexity(text);

      expect(result1).toEqual(result2);
      expect(engine.getPerformanceStats().cacheSize).toBeGreaterThan(0);
    });
  });

  // ===========================
  // Integration and Utility Tests
  // ===========================

  describe('Helper Functions', () => {
    test('Quick CEFR level function', () => {
      const level = getCEFRLevel("Hello, how are you today?");
      expect(['A1', 'A2']).toContain(level);
    });

    test('Batch processing', () => {
      const texts = [
        "Hello world.",
        "The scientific method requires systematic observation and analysis.",
        "Epistemological paradigms in contemporary discourse."
      ];

      const results = analyzeMultipleTexts(texts);

      expect(results).toHaveLength(3);
      expect(results[0].overall_level).toBe('A1');
      expect(['B1', 'B2', 'C1']).toContain(results[1].overall_level);
      expect(['C1', 'C2']).toContain(results[2].overall_level);
    });
  });

  // ===========================
  // Recommendation System Tests
  // ===========================

  describe('Adaptive Recommendations', () => {
    test('Simplification recommendations for complex text', () => {
      const complexText = "The paradigmatic conceptualization of epistemological frameworks necessitates comprehensive analytical methodologies.";
      const suggestions = engine.suggestModifications(complexText, 'B1');

      expect(suggestions).toContain(expect.stringMatching(/vocabulary|simpler|complex/i));
      expect(suggestions.length).toBeGreaterThan(0);
    });

    test('Enhancement recommendations for simple text', () => {
      const simpleText = "The cat is big. The dog is small. They are pets.";
      const suggestions = engine.suggestModifications(simpleText, 'B2');

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions).toContain(expect.stringMatching(/sophisticated|complex|structures/i));
    });

    test('Target level within range - fewer recommendations', () => {
      const appropriateText = "Environmental protection requires community involvement and government support through effective policies.";
      const suggestions = engine.suggestModifications(appropriateText, 'B1');

      // Should have fewer recommendations since it's already appropriate
      expect(suggestions.length).toBeLessThanOrEqual(2);
    });
  });

  // ===========================
  // Consistency and Reliability Tests
  // ===========================

  describe('Consistency and Reliability', () => {
    test('Consistent results across multiple analyses', () => {
      const text = "The research methodology demonstrates significant correlations between variables.";
      const results = Array(5).fill(null).map(() => engine.analyzeComplexity(text));

      const levels = results.map(r => r.overall_level);
      const scores = results.map(r => r.complexity_score);

      // All results should be identical due to caching
      expect(new Set(levels).size).toBe(1);
      expect(new Set(scores).size).toBe(1);
    });

    test('Gradual complexity progression', () => {
      const texts = [
        "I am happy.",
        "I am very happy today because the weather is nice.",
        "I am experiencing considerable satisfaction due to the favorable meteorological conditions.",
        "The contemporary atmospheric phenomena are conducive to an elevated state of psychological well-being.",
        "The prevailing meteorological conditions engender a profound sense of euphoria, manifesting through complex neurochemical processes."
      ];

      const results = texts.map(text => engine.analyzeComplexity(text));
      const scores = results.map(r => r.complexity_score);

      // Scores should generally increase with complexity
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBeGreaterThanOrEqual(scores[i - 1] * 0.8); // Allow some variance
      }
    });
  });

  // ===========================
  // Domain-Specific Validation
  // ===========================

  describe('Domain-Specific Text Types', () => {
    test('Academic text classification', () => {
      const academicText = "This study investigates the correlation between socioeconomic factors and educational achievement through quantitative analysis of longitudinal data from multiple institutions.";
      const result = engine.analyzeComplexity(academicText);

      expect(['B2', 'C1', 'C2']).toContain(result.overall_level);
      expect(result.metrics.academic_word_ratio).toBeGreaterThan(0.2);
    });

    test('Narrative text classification', () => {
      const narrativeText = "Once upon a time, there was a little girl who lived in a small village near the forest. Every morning, she would walk to the market with her grandmother to buy fresh bread and vegetables.";
      const result = engine.analyzeComplexity(narrativeText);

      expect(['A2', 'B1']).toContain(result.overall_level);
      expect(result.dimensions.syntactic).toBeLessThan(0.6);
    });

    test('Technical text classification', () => {
      const technicalText = "The algorithm implements a recursive binary search tree with balanced node insertion and deletion operations, optimizing time complexity to O(log n) for standard operations.";
      const result = engine.analyzeComplexity(technicalText);

      expect(['B2', 'C1', 'C2']).toContain(result.overall_level);
      expect(result.dimensions.lexical).toBeGreaterThan(0.6);
    });
  });

  // ===========================
  // Memory and Resource Management
  // ===========================

  describe('Resource Management', () => {
    test('Cache clearing functionality', () => {
      engine.analyzeComplexity("Test text for cache.");
      expect(engine.getPerformanceStats().cacheSize).toBeGreaterThan(0);

      engine.clearCache();
      expect(engine.getPerformanceStats().cacheSize).toBe(0);
    });

    test('Memory usage with large batch processing', () => {
      const texts = Array(100).fill(null).map((_, i) =>
        `Test sentence number ${i} with various complexity levels and different vocabulary.`
      );

      const results = engine.analyzeBatch(texts);

      expect(results).toHaveLength(100);
      expect(results.every(r => r.overall_level)).toBe(true);

      // Verify performance stats
      const stats = engine.getPerformanceStats();
      expect(stats.cacheSize).toBeGreaterThan(0);
    });
  });
});

// ===========================
// Custom Test Matchers
// ===========================

declare global {
  namespace Vi {
    interface Assertion<T = any> {
      toBeBetween(min: number, max: number): T;
      toBeOneOf(values: any[]): T;
    }
  }
}

// Custom matchers for better test readability
expect.extend({
  toBeBetween(received: number, min: number, max: number) {
    const pass = received >= min && received <= max;
    return {
      message: () => `expected ${received} to be between ${min} and ${max}`,
      pass
    };
  },
  toBeOneOf(received: any, values: any[]) {
    const pass = values.includes(received);
    return {
      message: () => `expected ${received} to be one of ${values.join(', ')}`,
      pass
    };
  }
});

// ===========================
// Performance Benchmarks
// ===========================

describe('Performance Benchmarks', () => {
  test('Analysis speed benchmark', () => {
    const texts = [
      "Short text.",
      "This is a medium-length text with several sentences that contain various grammatical structures and vocabulary items of different complexity levels.",
      "This is a comprehensive analysis of extremely complex linguistic phenomena that requires sophisticated understanding of multiple theoretical frameworks, including but not limited to psycholinguistics, sociolinguistics, computational linguistics, and cognitive science, all of which contribute to our understanding of language acquisition and processing in multilingual contexts.".repeat(3)
    ];

    const engine = new TextComplexityEngine();

    texts.forEach((text, index) => {
      const startTime = performance.now();
      const result = engine.analyzeComplexity(text);
      const endTime = performance.now();

      const duration = endTime - startTime;

      // Performance expectations based on text length
      if (index === 0) {
        expect(duration).toBeLessThan(50);  // Short text
      } else if (index === 1) {
        expect(duration).toBeLessThan(200); // Medium text
      } else {
        expect(duration).toBeLessThan(500); // Long text
      }

      expect(result).toBeDefined();
      expect(result.overall_level).toBeOneOf(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    });
  });
});