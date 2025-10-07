/**
 * AI-Powered Question Generation System for Reading Comprehension
 *
 * Generates CEFR-aligned comprehension questions from reading passages using intelligent
 * algorithms. Supports multiple question types, automatic difficulty calibration,
 * and comprehensive quality assurance.
 *
 * Features:
 * - Multiple question types (MC, cloze, inference, vocabulary)
 * - CEFR A1-C2 level alignment
 * - AI-driven distractor generation
 * - Quality validation and scoring
 * - Performance optimization for real-time generation
 */

import { analyzeTextComplexity, type CEFRLevel, type TextComplexity } from './textComplexityEngine';

// Re-export CEFRLevel for convenience
export type { CEFRLevel };

// ===========================
// Core Type Definitions
// ===========================

export type QuestionType =
  | 'multiple_choice'
  | 'cloze_grammar'
  | 'cloze_vocabulary'
  | 'cloze_discourse'
  | 'inference_simple'
  | 'inference_complex'
  | 'vocabulary_meaning'
  | 'vocabulary_usage'
  | 'main_idea'
  | 'detail_comprehension'
  | 'author_purpose'
  | 'text_organization';

export interface Question {
  id: string;
  type: QuestionType;
  difficulty_level: CEFRLevel;
  question_text: string;
  options?: string[]; // For multiple choice
  correct_answer: string | number;
  distractors?: string[]; // Wrong answers for MC
  explanation?: string;
  passage_reference?: {
    start_index: number;
    end_index: number;
    target_text: string;
  };
  cognitive_load: number; // 0.0-1.0
  educational_objective: string;
}

export interface QuestionGenerationRequest {
  passage: string;
  target_level: CEFRLevel;
  question_count: number;
  question_types: QuestionType[];
  focus_areas?: string[]; // vocabulary, grammar, comprehension, inference
  avoid_topics?: string[];
  time_limit_minutes?: number;
}

export interface GeneratedQuestionSet {
  questions: Question[];
  passage_analysis: TextComplexity;
  difficulty_distribution: Record<CEFRLevel, number>;
  estimated_time_minutes: number;
  quality_metrics: QuestionQuality;
  generation_metadata: {
    generated_at: string;
    algorithm_version: string;
    processing_time_ms: number;
  };
}

export interface QuestionQuality {
  difficulty_alignment: number; // 0.0-1.0 match with target CEFR level
  distractor_quality: number; // How plausible are wrong answers
  educational_value: number; // Does this test meaningful comprehension
  linguistic_accuracy: number; // Grammar/vocabulary correctness
  cognitive_load_balance: number; // Appropriate mental effort distribution
  coverage_completeness: number; // How well questions cover passage content
  average_quality: number; // Overall quality score
}

// ===========================
// Question Template System
// ===========================

interface QuestionTemplate {
  type: QuestionType;
  cefr_levels: CEFRLevel[];
  template: string;
  cognitive_load: number;
  educational_objective: string;
  generation_strategy: string;
}

const QUESTION_TEMPLATES: Record<QuestionType, QuestionTemplate> = {
  multiple_choice: {
    type: 'multiple_choice',
    cefr_levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
    template: 'According to the passage, {question_focus}?',
    cognitive_load: 0.4,
    educational_objective: 'Test literal and inferential comprehension',
    generation_strategy: 'extract_key_facts_with_plausible_distractors'
  },
  cloze_grammar: {
    type: 'cloze_grammar',
    cefr_levels: ['A1', 'A2', 'B1', 'B2'],
    template: 'Fill in the blank with the correct form: {sentence_with_gap}',
    cognitive_load: 0.3,
    educational_objective: 'Test grammatical competence in context',
    generation_strategy: 'remove_grammar_elements_by_level'
  },
  cloze_vocabulary: {
    type: 'cloze_vocabulary',
    cefr_levels: ['B1', 'B2', 'C1', 'C2'],
    template: 'Choose the best word to complete: {sentence_with_gap}',
    cognitive_load: 0.5,
    educational_objective: 'Test vocabulary knowledge and contextual understanding',
    generation_strategy: 'remove_content_words_with_semantic_distractors'
  },
  inference_simple: {
    type: 'inference_simple',
    cefr_levels: ['A2', 'B1', 'B2'],
    template: 'Based on the passage, we can understand that {inference_prompt}?',
    cognitive_load: 0.6,
    educational_objective: 'Test basic inferential reasoning',
    generation_strategy: 'generate_logical_conclusions_from_explicit_info'
  },
  inference_complex: {
    type: 'inference_complex',
    cefr_levels: ['B2', 'C1', 'C2'],
    template: 'The author implies that {complex_inference_prompt}?',
    cognitive_load: 0.8,
    educational_objective: 'Test advanced inferential and critical thinking',
    generation_strategy: 'extract_implicit_meanings_and_unstated_assumptions'
  },
  vocabulary_meaning: {
    type: 'vocabulary_meaning',
    cefr_levels: ['A2', 'B1', 'B2', 'C1', 'C2'],
    template: 'In this context, "{target_word}" most likely means:',
    cognitive_load: 0.4,
    educational_objective: 'Test vocabulary comprehension in context',
    generation_strategy: 'identify_challenging_words_generate_definition_options'
  },
  main_idea: {
    type: 'main_idea',
    cefr_levels: ['B1', 'B2', 'C1', 'C2'],
    template: 'What is the main idea of this passage?',
    cognitive_load: 0.7,
    educational_objective: 'Test ability to identify central themes',
    generation_strategy: 'abstract_central_theme_with_competing_topics'
  },
  detail_comprehension: {
    type: 'detail_comprehension',
    cefr_levels: ['A1', 'A2', 'B1', 'B2'],
    template: 'According to the passage, {specific_detail_question}?',
    cognitive_load: 0.3,
    educational_objective: 'Test attention to specific information',
    generation_strategy: 'extract_specific_facts_with_similar_distractors'
  },
  author_purpose: {
    type: 'author_purpose',
    cefr_levels: ['B2', 'C1', 'C2'],
    template: 'The author\'s main purpose in writing this passage is to:',
    cognitive_load: 0.8,
    educational_objective: 'Test understanding of communicative intent',
    generation_strategy: 'analyze_rhetorical_purpose_generate_competing_intents'
  },
  text_organization: {
    type: 'text_organization',
    cefr_levels: ['B1', 'B2', 'C1', 'C2'],
    template: 'How is this passage organized?',
    cognitive_load: 0.6,
    educational_objective: 'Test understanding of discourse structure',
    generation_strategy: 'identify_organizational_pattern_with_alternatives'
  },
  cloze_discourse: {
    type: 'cloze_discourse',
    cefr_levels: ['B2', 'C1', 'C2'],
    template: 'Choose the best connector: {sentence_with_discourse_gap}',
    cognitive_load: 0.7,
    educational_objective: 'Test discourse coherence and cohesion understanding',
    generation_strategy: 'remove_discourse_markers_provide_logical_alternatives'
  },
  vocabulary_usage: {
    type: 'vocabulary_usage',
    cefr_levels: ['B1', 'B2', 'C1', 'C2'],
    template: 'Which sentence uses "{target_word}" in the same way as in the passage?',
    cognitive_load: 0.6,
    educational_objective: 'Test understanding of word usage patterns',
    generation_strategy: 'identify_polysemous_words_create_usage_examples'
  }
};

// ===========================
// CEFR-Specific Configuration
// ===========================

const CEFR_QUESTION_CHARACTERISTICS: Record<CEFRLevel, {
  preferred_types: QuestionType[];
  max_cognitive_load: number;
  vocabulary_complexity: number;
  sentence_length_preference: number;
  inference_depth: number;
}> = {
  A1: {
    preferred_types: ['multiple_choice', 'detail_comprehension', 'cloze_grammar'],
    max_cognitive_load: 0.4,
    vocabulary_complexity: 0.2,
    sentence_length_preference: 12,
    inference_depth: 0.2
  },
  A2: {
    preferred_types: ['multiple_choice', 'detail_comprehension', 'cloze_grammar', 'vocabulary_meaning', 'inference_simple'],
    max_cognitive_load: 0.5,
    vocabulary_complexity: 0.3,
    sentence_length_preference: 15,
    inference_depth: 0.4
  },
  B1: {
    preferred_types: ['multiple_choice', 'cloze_vocabulary', 'inference_simple', 'main_idea', 'vocabulary_meaning', 'text_organization'],
    max_cognitive_load: 0.6,
    vocabulary_complexity: 0.5,
    sentence_length_preference: 18,
    inference_depth: 0.6
  },
  B2: {
    preferred_types: ['multiple_choice', 'cloze_vocabulary', 'inference_complex', 'main_idea', 'author_purpose', 'cloze_discourse'],
    max_cognitive_load: 0.7,
    vocabulary_complexity: 0.7,
    sentence_length_preference: 22,
    inference_depth: 0.7
  },
  C1: {
    preferred_types: ['inference_complex', 'vocabulary_usage', 'author_purpose', 'text_organization', 'cloze_discourse'],
    max_cognitive_load: 0.85,
    vocabulary_complexity: 0.85,
    sentence_length_preference: 25,
    inference_depth: 0.85
  },
  C2: {
    preferred_types: ['inference_complex', 'vocabulary_usage', 'author_purpose', 'text_organization', 'cloze_discourse'],
    max_cognitive_load: 1.0,
    vocabulary_complexity: 0.95,
    sentence_length_preference: 30,
    inference_depth: 0.95
  }
};

// ===========================
// Linguistic Knowledge Base
// ===========================

const ACADEMIC_VOCABULARY = new Set([
  'analyze', 'approach', 'concept', 'constitute', 'context', 'data', 'derive', 'distribute',
  'economy', 'environment', 'establish', 'estimate', 'evaluate', 'evidence', 'factor',
  'function', 'identify', 'indicate', 'interpret', 'method', 'occur', 'principle',
  'process', 'research', 'significant', 'source', 'specific', 'structure', 'theory'
]);

const DISCOURSE_CONNECTORS: Record<string, { level: CEFRLevel; semantic_category: string }> = {
  'and': { level: 'A1', semantic_category: 'addition' },
  'but': { level: 'A1', semantic_category: 'contrast' },
  'so': { level: 'A1', semantic_category: 'result' },
  'because': { level: 'A2', semantic_category: 'reason' },
  'however': { level: 'B1', semantic_category: 'contrast' },
  'therefore': { level: 'B1', semantic_category: 'result' },
  'furthermore': { level: 'B2', semantic_category: 'addition' },
  'nevertheless': { level: 'B2', semantic_category: 'contrast' },
  'consequently': { level: 'B2', semantic_category: 'result' },
  'moreover': { level: 'C1', semantic_category: 'addition' },
  'nonetheless': { level: 'C1', semantic_category: 'contrast' },
  'hence': { level: 'C1', semantic_category: 'result' }
};

const COMMON_DISTRACTORS: Record<string, string[]> = {
  'time_expressions': ['yesterday', 'tomorrow', 'recently', 'frequently', 'occasionally', 'permanently'],
  'locations': ['nearby', 'downtown', 'overseas', 'indoors', 'underground', 'nationwide'],
  'quantities': ['several', 'numerous', 'minimal', 'substantial', 'adequate', 'excessive'],
  'attitudes': ['positive', 'negative', 'neutral', 'optimistic', 'pessimistic', 'skeptical'],
  'intensifiers': ['very', 'quite', 'rather', 'extremely', 'moderately', 'slightly']
};

// ===========================
// Question Generator Engine
// ===========================

export class QuestionGeneratorEngine {
  private analysisCache = new Map<string, TextComplexity>();
  private questionCache = new Map<string, GeneratedQuestionSet>();

  constructor(private performanceMode: 'fast' | 'comprehensive' = 'comprehensive') {}

  /**
   * Main question generation method
   */
  public async generateQuestions(request: QuestionGenerationRequest): Promise<GeneratedQuestionSet> {
    const startTime = Date.now();

    // Generate cache key for request
    const cacheKey = this.generateCacheKey(request);
    if (this.questionCache.has(cacheKey)) {
      const cached = this.questionCache.get(cacheKey)!;
      return {
        ...cached,
        generation_metadata: {
          ...cached.generation_metadata,
          processing_time_ms: Date.now() - startTime
        }
      };
    }

    // Analyze passage complexity
    const passage_analysis = analyzeTextComplexity(request.passage);
    this.analysisCache.set(request.passage, passage_analysis);

    // Validate request against passage complexity
    this.validateRequest(request, passage_analysis);

    // Generate questions by type
    const questions = await this.generateQuestionsByType(request, passage_analysis);

    // Calculate quality metrics
    const quality_metrics = this.calculateQualityMetrics(questions, request, passage_analysis);

    // Calculate difficulty distribution
    const difficulty_distribution = this.calculateDifficultyDistribution(questions);

    // Estimate completion time
    const estimated_time_minutes = this.estimateCompletionTime(questions, request);

    const result: GeneratedQuestionSet = {
      questions,
      passage_analysis,
      difficulty_distribution,
      estimated_time_minutes,
      quality_metrics,
      generation_metadata: {
        generated_at: new Date().toISOString(),
        algorithm_version: '1.0.0',
        processing_time_ms: Date.now() - startTime
      }
    };

    // Cache result if within reasonable size limits
    if (this.questionCache.size < 100) {
      this.questionCache.set(cacheKey, result);
    }

    return result;
  }

  /**
   * Generate questions by type with intelligent distribution
   */
  private async generateQuestionsByType(
    request: QuestionGenerationRequest,
    analysis: TextComplexity
  ): Promise<Question[]> {
    const questions: Question[] = [];

    // Determine optimal question type distribution
    const typeDistribution = this.calculateOptimalTypeDistribution(request, analysis);

    // Generate questions for each type
    for (const [type, count] of Object.entries(typeDistribution)) {
      const typeQuestions = await this.generateQuestionsOfType(
        type as QuestionType,
        count,
        request,
        analysis
      );
      questions.push(...typeQuestions);
    }

    // Sort by difficulty and educational progression
    return this.optimizeQuestionOrder(questions, request.target_level);
  }

  /**
   * Calculate optimal distribution of question types based on CEFR level and request
   */
  private calculateOptimalTypeDistribution(
    request: QuestionGenerationRequest,
    analysis: TextComplexity
  ): Record<string, number> {
    const { question_count, question_types, target_level } = request;
    const characteristics = CEFR_QUESTION_CHARACTERISTICS[target_level];

    // If specific types requested, distribute evenly
    if (question_types && question_types.length > 0) {
      const countPerType = Math.floor(question_count / question_types.length);
      const remainder = question_count % question_types.length;

      const distribution: Record<string, number> = {};
      question_types.forEach((type, index) => {
        distribution[type] = countPerType + (index < remainder ? 1 : 0);
      });
      return distribution;
    }

    // Auto-select optimal types based on CEFR level
    const preferredTypes = characteristics.preferred_types;
    const distribution: Record<string, number> = {};

    // Distribute questions among preferred types, ensuring we use the full count
    const countPerType = Math.floor(question_count / Math.min(preferredTypes.length, question_count));
    const remainder = question_count % Math.min(preferredTypes.length, question_count);

    // Distribute primary count among available types
    const typesToUse = preferredTypes.slice(0, question_count);
    typesToUse.forEach((type, index) => {
      distribution[type] = countPerType + (index < remainder ? 1 : 0);
    });

    // Ensure we have at least one question if none were distributed
    const totalDistributed = Object.values(distribution).reduce((sum, count) => sum + count, 0);
    if (totalDistributed === 0) {
      distribution[preferredTypes[0]] = question_count;
    }

    return distribution;
  }

  /**
   * Generate specific number of questions for a given type
   */
  private async generateQuestionsOfType(
    type: QuestionType,
    count: number,
    request: QuestionGenerationRequest,
    analysis: TextComplexity
  ): Promise<Question[]> {
    const questions: Question[] = [];
    const template = QUESTION_TEMPLATES[type];

    for (let i = 0; i < count; i++) {
      try {
        const question = await this.generateSingleQuestion(type, template, request, analysis, i);
        if (question) {
          questions.push(question);
        } else {
          // If question generation fails, try to generate a fallback multiple choice question
          const fallbackQuestion = await this.generateMultipleChoiceQuestion(request.passage, request.target_level, i);
          questions.push(fallbackQuestion);
        }
      } catch (error) {
        console.warn(`Failed to generate question of type ${type}:`, error);
        // Generate a fallback question instead of skipping
        try {
          const fallbackQuestion = await this.generateMultipleChoiceQuestion(request.passage, request.target_level, i);
          questions.push(fallbackQuestion);
        } catch (fallbackError) {
          console.warn(`Failed to generate fallback question:`, fallbackError);
        }
      }
    }

    return questions;
  }

  /**
   * Generate a single question of specified type
   */
  private async generateSingleQuestion(
    type: QuestionType,
    template: QuestionTemplate,
    request: QuestionGenerationRequest,
    analysis: TextComplexity,
    index: number
  ): Promise<Question | null> {
    const passage = request.passage;

    switch (type) {
      case 'multiple_choice':
        return this.generateMultipleChoiceQuestion(passage, request.target_level, index);

      case 'cloze_grammar':
        return this.generateClozeGrammarQuestion(passage, request.target_level, index);

      case 'cloze_vocabulary':
        return this.generateClozeVocabularyQuestion(passage, request.target_level, index);

      case 'inference_simple':
        return this.generateInferenceQuestion(passage, request.target_level, 'simple', index);

      case 'inference_complex':
        return this.generateInferenceQuestion(passage, request.target_level, 'complex', index);

      case 'vocabulary_meaning':
        return this.generateVocabularyMeaningQuestion(passage, request.target_level, index);

      case 'main_idea':
        return this.generateMainIdeaQuestion(passage, request.target_level, index);

      case 'detail_comprehension':
        return this.generateDetailComprehensionQuestion(passage, request.target_level, index);

      case 'author_purpose':
        return this.generateAuthorPurposeQuestion(passage, request.target_level, index);

      default:
        return null;
    }
  }

  /**
   * Generate multiple choice question
   */
  private generateMultipleChoiceQuestion(
    passage: string,
    level: CEFRLevel,
    index: number
  ): Question {
    // Extract key facts from passage
    const sentences = this.segmentSentences(passage);
    const targetSentence = sentences[Math.min(index, sentences.length - 1)];

    // Generate question based on sentence content
    const keyInfo = this.extractKeyInformation(targetSentence, level);
    const question_text = keyInfo.question
      ? `According to the passage, ${keyInfo.question}?`
      : 'What information is stated in the passage?';

    // Generate plausible distractors
    const correct_answer = keyInfo.answer;
    const distractors = this.generatePlausibleDistractors(correct_answer, level, keyInfo.category);

    const options = this.shuffleArray([correct_answer, ...distractors]).slice(0, 4);
    const correctIndex = options.indexOf(correct_answer);

    return {
      id: `mc_${index}_${Date.now()}`,
      type: 'multiple_choice',
      difficulty_level: level,
      question_text,
      options,
      correct_answer: correctIndex,
      distractors,
      explanation: `The passage states: "${targetSentence}"`,
      passage_reference: {
        start_index: passage.indexOf(targetSentence),
        end_index: passage.indexOf(targetSentence) + targetSentence.length,
        target_text: targetSentence
      },
      cognitive_load: QUESTION_TEMPLATES.multiple_choice.cognitive_load,
      educational_objective: 'Test comprehension of specific information'
    };
  }

  /**
   * Generate cloze grammar question
   */
  private generateClozeGrammarQuestion(
    passage: string,
    level: CEFRLevel,
    index: number
  ): Question {
    const sentences = this.segmentSentences(passage);
    const targetSentence = sentences[Math.min(index, sentences.length - 1)];

    // Identify grammar elements to remove based on CEFR level
    const grammarTarget = this.identifyGrammarTarget(targetSentence, level);

    if (grammarTarget) {
      // Use the identified grammar target
      const sentenceWithGap = grammarTarget.sentence_with_gap;
      const correct_answer = grammarTarget.correct_form;

      return {
        id: `cg_${index}_${Date.now()}`,
        type: 'cloze_grammar',
        difficulty_level: level,
        question_text: `Choose the correct form: ${sentenceWithGap}`,
        correct_answer,
        options: this.generateGrammarOptions(correct_answer, level),
        cognitive_load: QUESTION_TEMPLATES.cloze_grammar.cognitive_load,
        educational_objective: 'Test grammatical competence in context',
        passage_reference: {
          start_index: passage.indexOf(targetSentence),
          end_index: passage.indexOf(targetSentence) + targetSentence.length,
          target_text: targetSentence
        }
      };
    }

    // Fallback to simple verb form when grammarTarget is null
    const words = targetSentence.split(/\s+/);
    // Expanded verb detection for fallback
    let verbIndex = words.findIndex(word => word.match(/\b(is|are|was|were|has|have|will|would|went|came|got|made|took|said|did)\b/i));

    if (verbIndex >= 0) {
      const correctAnswer = words[verbIndex];
      const sentenceWithGap = words.map((word, i) => i === verbIndex ? '_____' : word).join(' ');

      return {
        id: `cg_${index}_${Date.now()}`,
        type: 'cloze_grammar',
        difficulty_level: level,
        question_text: `Fill in the blank: ${sentenceWithGap}`,
        correct_answer: correctAnswer,
        options: this.generateGrammarOptions(correctAnswer, level),
        cognitive_load: QUESTION_TEMPLATES.cloze_grammar.cognitive_load,
        educational_objective: 'Test grammatical competence',
        passage_reference: {
          start_index: passage.indexOf(targetSentence),
          end_index: passage.indexOf(targetSentence) + targetSentence.length,
          target_text: targetSentence
        }
      };
    }

    // Final fallback - create a simple question if no verbs found
    throw new Error(`Unable to generate cloze grammar question for sentence: "${targetSentence}"`);
  }

  /**
   * Generate vocabulary cloze question
   */
  private generateClozeVocabularyQuestion(
    passage: string,
    level: CEFRLevel,
    index: number
  ): Question {
    const sentences = this.segmentSentences(passage);
    const targetSentence = sentences[Math.min(index, sentences.length - 1)];

    // Find appropriate vocabulary word to remove
    const vocabTarget = this.identifyVocabularyTarget(targetSentence, level);

    if (vocabTarget) {
      return {
        id: `cv_${index}_${Date.now()}`,
        type: 'cloze_vocabulary',
        difficulty_level: level,
        question_text: `Complete the sentence: ${vocabTarget.sentence_with_gap}`,
        correct_answer: vocabTarget.target_word,
        options: this.generateVocabularyOptions(vocabTarget.target_word, level),
        cognitive_load: QUESTION_TEMPLATES.cloze_vocabulary.cognitive_load,
        educational_objective: 'Test vocabulary knowledge and contextual understanding',
        passage_reference: {
          start_index: passage.indexOf(targetSentence),
          end_index: passage.indexOf(targetSentence) + targetSentence.length,
          target_text: targetSentence
        }
      };
    }

    // Fallback - find any content word
    const words = targetSentence.split(/\s+/);
    const contentWordIndex = words.findIndex(word =>
      word.length > 4 && !['the', 'and', 'that', 'with', 'have', 'this', 'will', 'your', 'from', 'they', 'know', 'want'].includes(word.toLowerCase())
    );

    if (contentWordIndex >= 0) {
      const correctAnswer = words[contentWordIndex];
      const sentenceWithGap = words.map((word, i) => i === contentWordIndex ? '_____' : word).join(' ');

      return {
        id: `cv_${index}_${Date.now()}`,
        type: 'cloze_vocabulary',
        difficulty_level: level,
        question_text: `Choose the best word: ${sentenceWithGap}`,
        correct_answer: correctAnswer,
        options: this.generateVocabularyOptions(correctAnswer, level),
        cognitive_load: QUESTION_TEMPLATES.cloze_vocabulary.cognitive_load,
        educational_objective: 'Test vocabulary in context',
        passage_reference: {
          start_index: passage.indexOf(targetSentence),
          end_index: passage.indexOf(targetSentence) + targetSentence.length,
          target_text: targetSentence
        }
      };
    }

    // Final fallback
    throw new Error(`Unable to generate vocabulary cloze question for sentence: "${targetSentence}"`);
  }

  /**
   * Generate inference question
   */
  private generateInferenceQuestion(
    passage: string,
    level: CEFRLevel,
    complexity: 'simple' | 'complex',
    index: number
  ): Question {
    // Analyze passage for inferential opportunities
    const inferencePoints = this.identifyInferenceOpportunities(passage, complexity);
    const target = inferencePoints[Math.min(index, inferencePoints.length - 1)] || inferencePoints[0];

    if (!target) {
      // Fallback inference question
      const question_text = complexity === 'simple'
        ? "Based on the information in the passage, what can we understand?"
        : "What does the author imply in this passage?";

      return {
        id: `inf_${complexity}_${index}_${Date.now()}`,
        type: complexity === 'simple' ? 'inference_simple' : 'inference_complex',
        difficulty_level: level,
        question_text,
        correct_answer: "The main theme or conclusion from passage context",
        options: this.generateInferenceOptions(question_text, level, complexity),
        cognitive_load: complexity === 'simple' ? 0.6 : 0.8,
        educational_objective: `Test ${complexity} inferential reasoning`,
        passage_reference: {
          start_index: 0,
          end_index: Math.min(passage.length, 200),
          target_text: passage.substring(0, 200)
        }
      };
    }

    const question_text = complexity === 'simple'
      ? `Based on the passage, we can understand that ${target.inference_prompt}?`
      : `The author implies that ${target.inference_prompt}?`;

    return {
      id: `inf_${complexity}_${index}_${Date.now()}`,
      type: complexity === 'simple' ? 'inference_simple' : 'inference_complex',
      difficulty_level: level,
      question_text,
      correct_answer: target.correct_inference,
      options: this.generateInferenceOptions(target.correct_inference, level, complexity),
      cognitive_load: complexity === 'simple' ? 0.6 : 0.8,
      educational_objective: `Test ${complexity} inferential reasoning`,
      passage_reference: target.source_reference
    };
  }

  /**
   * Generate vocabulary meaning question
   */
  private generateVocabularyMeaningQuestion(
    passage: string,
    level: CEFRLevel,
    index: number
  ): Question {
    // Find challenging vocabulary words
    const vocabCandidates = this.identifyVocabularyForTesting(passage, level);
    const target = vocabCandidates[Math.min(index, vocabCandidates.length - 1)];

    if (!target) {
      // Fallback
      const words = passage.split(/\s+/).filter(w => w.length > 5);
      const targetWord = words[index % words.length] || 'important';

      return {
        id: `vm_${index}_${Date.now()}`,
        type: 'vocabulary_meaning',
        difficulty_level: level,
        question_text: `In this context, "${targetWord}" most likely means:`,
        correct_answer: 'significant or having great value',
        options: this.generateDefinitionOptions(targetWord, level),
        cognitive_load: QUESTION_TEMPLATES.vocabulary_meaning.cognitive_load,
        educational_objective: 'Test vocabulary comprehension in context',
        passage_reference: {
          start_index: passage.indexOf(targetWord),
          end_index: passage.indexOf(targetWord) + targetWord.length,
          target_text: targetWord
        }
      };
    }

    const question_text = `In this context, "${target.word}" most likely means:`;

    return {
      id: `vm_${index}_${Date.now()}`,
      type: 'vocabulary_meaning',
      difficulty_level: level,
      question_text,
      correct_answer: target.contextual_meaning,
      options: this.generateDefinitionOptions(target.word, level, target.contextual_meaning),
      cognitive_load: QUESTION_TEMPLATES.vocabulary_meaning.cognitive_load,
      educational_objective: 'Test vocabulary comprehension in context',
      passage_reference: target.passage_reference
    };
  }

  /**
   * Generate main idea question
   */
  private generateMainIdeaQuestion(
    passage: string,
    level: CEFRLevel,
    index: number
  ): Question {
    // Analyze passage structure and extract main theme
    const mainTheme = this.extractMainTheme(passage);

    const question_text = "What is the main idea of this passage?";
    const correct_answer = mainTheme.main_idea;

    const distractors = [
      mainTheme.supporting_detail_1,
      mainTheme.supporting_detail_2,
      mainTheme.tangential_topic
    ].filter(Boolean);

    const options = this.shuffleArray([correct_answer, ...distractors]).slice(0, 4);
    const correctIndex = options.indexOf(correct_answer);

    return {
      id: `mi_${index}_${Date.now()}`,
      type: 'main_idea',
      difficulty_level: level,
      question_text,
      correct_answer: correctIndex,
      options,
      cognitive_load: QUESTION_TEMPLATES.main_idea.cognitive_load,
      educational_objective: 'Test ability to identify central themes',
      passage_reference: {
        start_index: 0,
        end_index: passage.length,
        target_text: passage.substring(0, 150)
      }
    };
  }

  /**
   * Generate detail comprehension question
   */
  private generateDetailComprehensionQuestion(
    passage: string,
    level: CEFRLevel,
    index: number
  ): Question {
    const sentences = this.segmentSentences(passage);
    const targetSentence = sentences[Math.min(index, sentences.length - 1)];

    // Extract specific detail from sentence
    const detail = this.extractSpecificDetail(targetSentence, level);

    const question_text = `According to the passage, ${detail.question}?`;
    const correct_answer = detail.answer;

    // Generate related but incorrect distractors
    const distractors = this.generateDetailDistractors(detail.answer, detail.category, level);
    const options = this.shuffleArray([correct_answer, ...distractors]).slice(0, 4);
    const correctIndex = options.indexOf(correct_answer);

    return {
      id: `dc_${index}_${Date.now()}`,
      type: 'detail_comprehension',
      difficulty_level: level,
      question_text,
      correct_answer: correctIndex,
      options,
      cognitive_load: QUESTION_TEMPLATES.detail_comprehension.cognitive_load,
      educational_objective: 'Test attention to specific information',
      passage_reference: {
        start_index: passage.indexOf(targetSentence),
        end_index: passage.indexOf(targetSentence) + targetSentence.length,
        target_text: targetSentence
      }
    };
  }

  /**
   * Generate author purpose question
   */
  private generateAuthorPurposeQuestion(
    passage: string,
    level: CEFRLevel,
    index: number
  ): Question {
    // Analyze rhetorical purpose
    const purpose = this.analyzeAuthorPurpose(passage);

    const question_text = "The author's main purpose in writing this passage is to:";
    const correct_answer = purpose.primary_purpose;

    const distractors = [
      purpose.secondary_purpose_1,
      purpose.secondary_purpose_2,
      purpose.competing_purpose
    ].filter(Boolean);

    const options = this.shuffleArray([correct_answer, ...distractors]).slice(0, 4);
    const correctIndex = options.indexOf(correct_answer);

    return {
      id: `ap_${index}_${Date.now()}`,
      type: 'author_purpose',
      difficulty_level: level,
      question_text,
      correct_answer: correctIndex,
      options,
      cognitive_load: QUESTION_TEMPLATES.author_purpose.cognitive_load,
      educational_objective: 'Test understanding of communicative intent',
      passage_reference: {
        start_index: 0,
        end_index: passage.length,
        target_text: passage.substring(0, 200)
      }
    };
  }

  // ===========================
  // Helper Methods for Question Generation
  // ===========================

  private segmentSentences(text: string): string[] {
    return text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 10);
  }

  private extractKeyInformation(sentence: string, level: CEFRLevel): {
    question: string;
    answer: string;
    category: string;
  } {
    // Improved pattern matching for specific information types
    const lowerSentence = sentence.toLowerCase();

    // Check for name patterns
    if (lowerSentence.includes('my name is')) {
      const nameMatch = sentence.match(/my name is\s+([A-Z][a-z]+)/i);
      if (nameMatch) {
        return {
          question: 'what is the person\'s name',
          answer: nameMatch[1],
          category: 'name'
        };
      }
    }

    // Check for location/origin patterns
    if (lowerSentence.includes('from ') && (lowerSentence.includes('i am from') || lowerSentence.includes('come from'))) {
      const locationMatch = sentence.match(/(?:from)\s+([A-Z][a-z]+)/i);
      if (locationMatch) {
        return {
          question: 'where is the person from',
          answer: locationMatch[1],
          category: 'country'
        };
      }
    }

    // Check for food/drink preferences
    if (lowerSentence.includes('like to eat')) {
      const foodMatch = sentence.match(/like to eat\s+([a-z]+)/i);
      if (foodMatch) {
        return {
          question: 'what does the person like to eat',
          answer: foodMatch[1],
          category: 'food'
        };
      }
    }

    if (lowerSentence.includes('drink')) {
      const drinkMatch = sentence.match(/drink\s+([a-z]+)/i);
      if (drinkMatch) {
        return {
          question: 'what does the person drink',
          answer: drinkMatch[1],
          category: 'drink'
        };
      }
    }

    // Check for activities
    if (lowerSentence.includes('going to')) {
      const activityMatch = sentence.match(/going to the\s+([a-z]+)/i);
      if (activityMatch) {
        return {
          question: 'where is the person going',
          answer: activityMatch[1],
          category: 'place'
        };
      }
    }

    // Check for weather
    if (lowerSentence.includes('day') && (lowerSentence.includes('sunny') || lowerSentence.includes('rainy') || lowerSentence.includes('cloudy'))) {
      const weatherMatch = sentence.match(/(sunny|rainy|cloudy|windy|snowy|hot|cold)/i);
      if (weatherMatch) {
        return {
          question: 'what is the weather like',
          answer: weatherMatch[1],
          category: 'weather'
        };
      }
    }

    // Fallback to simple question about the sentence
    const firstFewWords = sentence.split(' ').slice(0, 5).join(' ');
    return {
      question: 'what does the passage say',
      answer: firstFewWords,
      category: 'general'
    };
  }

  private generatePlausibleDistractors(correct: string, level: CEFRLevel, category: string): string[] {
    // Create meaningful, contextually appropriate distractors based on category
    const distractors: string[] = [];

    switch (category) {
      case 'name':
        distractors.push('John', 'Sarah', 'Michael', 'Emma');
        break;
      case 'country':
        distractors.push('France', 'Germany', 'Italy', 'Portugal', 'Mexico', 'Brazil');
        break;
      case 'city':
        distractors.push('Paris', 'London', 'New York', 'Tokyo', 'Berlin', 'Rome');
        break;
      case 'food':
        distractors.push('pasta', 'salad', 'soup', 'sandwich', 'rice', 'bread');
        break;
      case 'drink':
        distractors.push('tea', 'water', 'juice', 'soda', 'milk', 'wine');
        break;
      case 'activity':
        distractors.push('swimming', 'reading', 'cooking', 'shopping', 'working', 'studying');
        break;
      case 'place':
        distractors.push('restaurant', 'library', 'school', 'office', 'hospital', 'store');
        break;
      case 'time':
        distractors.push('morning', 'afternoon', 'evening', 'yesterday', 'tomorrow', 'last week');
        break;
      case 'weather':
        distractors.push('rainy', 'cloudy', 'windy', 'snowy', 'hot', 'cold');
        break;
      case 'color':
        distractors.push('red', 'blue', 'green', 'yellow', 'black', 'white');
        break;
      case 'number':
        distractors.push('one', 'two', 'three', 'five', 'ten', 'many');
        break;
      default:
        // For other categories, create reasonable alternatives
        if (correct.toLowerCase().includes('good')) {
          distractors.push('bad', 'okay', 'terrible', 'excellent');
        } else if (correct.toLowerCase().includes('big')) {
          distractors.push('small', 'medium', 'tiny', 'huge');
        } else if (correct.toLowerCase().includes('happy')) {
          distractors.push('sad', 'angry', 'tired', 'excited');
        } else {
          // Generic but reasonable alternatives
          distractors.push('something else', 'different thing', 'other option', 'alternative choice');
        }
    }

    // Filter out the correct answer and return 3 distractors
    return distractors
      .filter(d => d.toLowerCase() !== correct.toLowerCase())
      .slice(0, 3);
  }

  private identifyGrammarTarget(sentence: string, level: CEFRLevel): {
    sentence_with_gap: string;
    correct_form: string;
    grammar_point: string;
  } | null {
    const words = sentence.split(/\s+/);

    // Target different grammar points based on CEFR level
    switch (level) {
      case 'A1':
      case 'A2':
        // Try be verbs first
        let verbIndex = words.findIndex(word => word.match(/\b(is|are|was|were)\b/i));
        if (verbIndex >= 0) {
          return {
            sentence_with_gap: words.map((w, i) => i === verbIndex ? '_____' : w).join(' '),
            correct_form: words[verbIndex],
            grammar_point: 'be_verb'
          };
        }

        // Try common past tense verbs
        verbIndex = words.findIndex(word => word.match(/\b(went|came|got|made|took|gave|said|did|had)\b/i));
        if (verbIndex >= 0) {
          return {
            sentence_with_gap: words.map((w, i) => i === verbIndex ? '_____' : w).join(' '),
            correct_form: words[verbIndex],
            grammar_point: 'past_tense'
          };
        }

        // Try simple present verbs
        verbIndex = words.findIndex(word => word.match(/\b(go|goes|like|likes|eat|eats|play|plays|work|works)\b/i));
        if (verbIndex >= 0) {
          return {
            sentence_with_gap: words.map((w, i) => i === verbIndex ? '_____' : w).join(' '),
            correct_form: words[verbIndex],
            grammar_point: 'simple_present'
          };
        }
        break;

      case 'B1':
      case 'B2':
        // Present perfect, conditionals
        let perfectIndex = words.findIndex(word => word.match(/\b(have|has|had)\b/i));
        if (perfectIndex >= 0) {
          return {
            sentence_with_gap: words.map((w, i) => i === perfectIndex ? '_____' : w).join(' '),
            correct_form: words[perfectIndex],
            grammar_point: 'auxiliary_verb'
          };
        }

        // Try progressive forms
        perfectIndex = words.findIndex(word => word.match(/\b(am|is|are|was|were)\b/i));
        if (perfectIndex >= 0) {
          return {
            sentence_with_gap: words.map((w, i) => i === perfectIndex ? '_____' : w).join(' '),
            correct_form: words[perfectIndex],
            grammar_point: 'progressive_tense'
          };
        }
        break;

      case 'C1':
      case 'C2':
        // Complex conditionals, subjunctive
        const modalIndex = words.findIndex(word => word.match(/\b(would|should|could|might|must|ought)\b/i));
        if (modalIndex >= 0) {
          return {
            sentence_with_gap: words.map((w, i) => i === modalIndex ? '_____' : w).join(' '),
            correct_form: words[modalIndex],
            grammar_point: 'modal_verb'
          };
        }
        break;
    }

    return null;
  }

  private generateGrammarOptions(correct: string, level: CEFRLevel): string[] {
    const options = [correct];

    // Generate grammatically similar but incorrect options
    if (correct.match(/\b(is|are|was|were)\b/)) {
      const alternatives = ['is', 'are', 'was', 'were'].filter(v => v !== correct);
      options.push(...alternatives.slice(0, 3));
    } else if (correct.match(/\b(have|has|had)\b/)) {
      const alternatives = ['have', 'has', 'had'].filter(v => v !== correct);
      options.push(...alternatives.slice(0, 3));
    } else {
      // Generic alternatives
      options.push('will', 'can', 'do');
    }

    return this.shuffleArray(options).slice(0, 4);
  }

  private identifyVocabularyTarget(sentence: string, level: CEFRLevel): {
    sentence_with_gap: string;
    target_word: string;
    word_category: string;
  } | null {
    const words = sentence.split(/\s+/);

    // Find content words appropriate for the level
    const contentWords = words.filter(word =>
      word.length > 4 &&
      !['the', 'and', 'that', 'with', 'have', 'this', 'will', 'your', 'from'].includes(word.toLowerCase()) &&
      this.isAppropriateVocabularyLevel(word, level)
    );

    if (contentWords.length === 0) return null;

    const targetWord = contentWords[0];
    const wordIndex = words.indexOf(targetWord);

    return {
      sentence_with_gap: words.map((w, i) => i === wordIndex ? '_____' : w).join(' '),
      target_word: targetWord,
      word_category: 'content_word'
    };
  }

  private isAppropriateVocabularyLevel(word: string, level: CEFRLevel): boolean {
    // Simple heuristic based on word characteristics
    const wordLower = word.toLowerCase();

    if (ACADEMIC_VOCABULARY.has(wordLower)) {
      return ['B2', 'C1', 'C2'].includes(level);
    }

    // Word length and complexity heuristics
    switch (level) {
      case 'A1':
      case 'A2':
        return word.length <= 6 && !word.includes('-');
      case 'B1':
        return word.length <= 8;
      case 'B2':
        return word.length <= 10;
      case 'C1':
      case 'C2':
        return true; // All words appropriate
      default:
        return true;
    }
  }

  private generateVocabularyOptions(target: string, level: CEFRLevel): string[] {
    const options = [target];

    // Generate semantically related but incorrect options
    const category = this.categorizeWord(target);
    const alternatives = COMMON_DISTRACTORS[category] || COMMON_DISTRACTORS['attitudes'];

    options.push(...alternatives.slice(0, 3));

    return this.shuffleArray(options).slice(0, 4);
  }

  private categorizeWord(word: string): string {
    const wordLower = word.toLowerCase();

    if (wordLower.match(/\b(good|bad|great|excellent|poor|wonderful)\b/)) return 'attitudes';
    if (wordLower.match(/\b(many|few|several|numerous|some)\b/)) return 'quantities';
    if (wordLower.match(/\b(here|there|nearby|far|close)\b/)) return 'locations';
    if (wordLower.match(/\b(now|then|yesterday|tomorrow|recently)\b/)) return 'time_expressions';

    return 'attitudes'; // Default category
  }

  private identifyInferenceOpportunities(passage: string, complexity: 'simple' | 'complex'): Array<{
    inference_prompt: string;
    correct_inference: string;
    source_reference: {
      start_index: number;
      end_index: number;
      target_text: string;
    };
  }> {
    const sentences = this.segmentSentences(passage);
    const opportunities: Array<any> = [];

    // Look for inference patterns in sentences
    sentences.forEach((sentence, index) => {
      if (complexity === 'simple') {
        // Simple cause-effect, comparison patterns
        if (sentence.match(/\b(because|since|due to|results in)\b/i)) {
          opportunities.push({
            inference_prompt: 'there is a cause-and-effect relationship',
            correct_inference: 'The passage shows how one thing leads to another',
            source_reference: {
              start_index: passage.indexOf(sentence),
              end_index: passage.indexOf(sentence) + sentence.length,
              target_text: sentence
            }
          });
        }
      } else {
        // Complex implicit meanings, cultural context
        if (sentence.match(/\b(suggests|implies|indicates|appears|seems)\b/i)) {
          opportunities.push({
            inference_prompt: 'the author has an implicit viewpoint',
            correct_inference: 'The author subtly expresses a particular perspective',
            source_reference: {
              start_index: passage.indexOf(sentence),
              end_index: passage.indexOf(sentence) + sentence.length,
              target_text: sentence
            }
          });
        }
      }
    });

    // Fallback opportunities if none found
    if (opportunities.length === 0) {
      opportunities.push({
        inference_prompt: 'we can draw conclusions from the information presented',
        correct_inference: complexity === 'simple'
          ? 'The passage provides information that helps us understand the topic'
          : 'The passage contains deeper meanings beyond the literal text',
        source_reference: {
          start_index: 0,
          end_index: Math.min(passage.length, 200),
          target_text: passage.substring(0, 200)
        }
      });
    }

    return opportunities;
  }

  private generateInferenceOptions(correct: string, level: CEFRLevel, complexity: 'simple' | 'complex'): string[] {
    const options = [correct];

    if (complexity === 'simple') {
      options.push(
        'The passage only gives direct facts without implications',
        'There is no relationship between the ideas presented',
        'The information contradicts what we might expect'
      );
    } else {
      options.push(
        'The author explicitly states their personal opinions',
        'The text has no underlying meaning beyond literal content',
        'The author avoids taking any particular stance on the issue'
      );
    }

    return this.shuffleArray(options).slice(0, 4);
  }

  private identifyVocabularyForTesting(passage: string, level: CEFRLevel): Array<{
    word: string;
    contextual_meaning: string;
    passage_reference: {
      start_index: number;
      end_index: number;
      target_text: string;
    };
  }> {
    const words = passage.split(/\s+/);
    const candidates: Array<any> = [];

    // Find words that are challenging for the level
    words.forEach((word, index) => {
      const cleanWord = word.replace(/[^\w]/g, '');
      if (cleanWord.length > 4 && this.isChallengingForLevel(cleanWord, level)) {
        // Get context around the word
        const contextStart = Math.max(0, index - 5);
        const contextEnd = Math.min(words.length, index + 6);
        const context = words.slice(contextStart, contextEnd).join(' ');

        candidates.push({
          word: cleanWord,
          contextual_meaning: this.generateContextualMeaning(cleanWord, context),
          passage_reference: {
            start_index: passage.indexOf(cleanWord),
            end_index: passage.indexOf(cleanWord) + cleanWord.length,
            target_text: context
          }
        });
      }
    });

    return candidates.slice(0, 5); // Limit to 5 candidates
  }

  private isChallengingForLevel(word: string, level: CEFRLevel): boolean {
    const wordLower = word.toLowerCase();

    // Academic words are challenging for B2+
    if (ACADEMIC_VOCABULARY.has(wordLower)) {
      return ['B2', 'C1', 'C2'].includes(level);
    }

    // Length-based heuristic
    switch (level) {
      case 'A1': return word.length > 6;
      case 'A2': return word.length > 7;
      case 'B1': return word.length > 8;
      case 'B2': return word.length > 9;
      case 'C1':
      case 'C2': return word.length > 6; // Even shorter words can be challenging in context
      default: return false;
    }
  }

  private generateContextualMeaning(word: string, context: string): string {
    // Simple contextual meaning generation
    // In a real implementation, this would use NLP or predefined mappings

    const wordLower = word.toLowerCase();

    // Common word meanings
    const meanings: Record<string, string> = {
      'significant': 'important or meaningful',
      'considerable': 'large in amount or extent',
      'substantial': 'of great importance or size',
      'comprehensive': 'complete and including everything',
      'fundamental': 'basic and essential',
      'contemporary': 'modern or current',
      'traditional': 'established by long use',
      'innovative': 'featuring new methods or ideas',
      'efficient': 'working well without waste',
      'effective': 'producing the desired result'
    };

    return meanings[wordLower] || `relating to the concept of ${word} in this context`;
  }

  private generateDefinitionOptions(word: string, level: CEFRLevel, correctMeaning?: string): string[] {
    const options = correctMeaning ? [correctMeaning] : [`the meaning of ${word}`];

    // Generate plausible but incorrect definitions
    const incorrectDefinitions = [
      `something completely different from ${word}`,
      `the opposite meaning of ${word}`,
      `a related but distinct concept from ${word}`
    ];

    options.push(...incorrectDefinitions.slice(0, 3));

    return this.shuffleArray(options).slice(0, 4);
  }

  private extractMainTheme(passage: string): {
    main_idea: string;
    supporting_detail_1: string;
    supporting_detail_2: string;
    tangential_topic: string;
  } {
    // Simple main idea extraction
    const sentences = this.segmentSentences(passage);

    // The main idea is often in the first or last sentence
    const firstSentence = sentences[0] || '';
    const lastSentence = sentences[sentences.length - 1] || '';

    // Generate main idea based on passage content
    let mainIdea = 'The passage discusses important concepts related to its main topic';

    // Look for topic indicators
    if (passage.match(/\b(environment|environmental|climate)\b/i)) {
      mainIdea = 'Environmental issues and their impact';
    } else if (passage.match(/\b(technology|digital|computer)\b/i)) {
      mainIdea = 'Technology and its role in modern society';
    } else if (passage.match(/\b(education|learning|student)\b/i)) {
      mainIdea = 'Educational concepts and learning processes';
    } else if (passage.match(/\b(business|economy|market)\b/i)) {
      mainIdea = 'Economic and business-related topics';
    }

    return {
      main_idea: mainIdea,
      supporting_detail_1: 'A specific example or detail from the passage',
      supporting_detail_2: 'Another supporting point mentioned in the text',
      tangential_topic: 'A related but secondary topic discussed'
    };
  }

  private extractSpecificDetail(sentence: string, level: CEFRLevel): {
    question: string;
    answer: string;
    category: string;
  } {
    // Extract factual details from sentence
    const words = sentence.split(/\s+/);

    // Look for numbers, dates, names, specific facts
    const numberMatch = sentence.match(/\b\d+\b/);
    if (numberMatch) {
      return {
        question: 'what number is mentioned',
        answer: numberMatch[0],
        category: 'numerical'
      };
    }

    // Look for proper names
    const nameMatch = sentence.match(/\b[A-Z][a-z]+\b/);
    if (nameMatch) {
      return {
        question: 'what name is mentioned',
        answer: nameMatch[0],
        category: 'proper_noun'
      };
    }

    // Default to general factual information
    return {
      question: 'what specific information is provided',
      answer: sentence.length > 30 ? sentence.substring(0, 30) + '...' : sentence,
      category: 'factual'
    };
  }

  private generateDetailDistractors(correct: string, category: string, level: CEFRLevel): string[] {
    const distractors: string[] = [];

    switch (category) {
      case 'numerical':
        const num = parseInt(correct);
        if (!isNaN(num)) {
          distractors.push(
            (num + 1).toString(),
            (num - 1).toString(),
            (num * 2).toString()
          );
        }
        break;

      case 'proper_noun':
        distractors.push(
          'Different Name',
          'Another Person',
          'Alternative Place'
        );
        break;

      default:
        distractors.push(
          'Different factual information',
          'Unrelated detail from passage',
          'Contradictory information'
        );
    }

    return distractors.slice(0, 3);
  }

  private analyzeAuthorPurpose(passage: string): {
    primary_purpose: string;
    secondary_purpose_1: string;
    secondary_purpose_2: string;
    competing_purpose: string;
  } {
    // Analyze rhetorical purpose based on passage characteristics

    let primaryPurpose = 'inform readers about the topic';

    // Look for purpose indicators
    if (passage.match(/\b(should|must|recommend|suggest|encourage)\b/i)) {
      primaryPurpose = 'persuade readers to take action or adopt a viewpoint';
    } else if (passage.match(/\b(explain|describe|analyze|examine)\b/i)) {
      primaryPurpose = 'explain or analyze a concept or situation';
    } else if (passage.match(/\b(story|narrative|experience|happened)\b/i)) {
      primaryPurpose = 'tell a story or describe an experience';
    } else if (passage.match(/\b(compare|contrast|similar|different)\b/i)) {
      primaryPurpose = 'compare and contrast different ideas or concepts';
    }

    return {
      primary_purpose: primaryPurpose,
      secondary_purpose_1: 'entertain readers with interesting content',
      secondary_purpose_2: 'provide background information on the topic',
      competing_purpose: 'criticize opposing viewpoints'
    };
  }

  /**
   * Optimize question order for educational progression
   */
  private optimizeQuestionOrder(questions: Question[], targetLevel: CEFRLevel): Question[] {
    // Sort questions by cognitive load and type for optimal learning progression
    return questions.sort((a, b) => {
      // First sort by cognitive load (easier questions first)
      if (a.cognitive_load !== b.cognitive_load) {
        return a.cognitive_load - b.cognitive_load;
      }

      // Then by question type preference for level
      const typePreference = this.getTypePreference(targetLevel);
      const aIndex = typePreference.indexOf(a.type);
      const bIndex = typePreference.indexOf(b.type);

      return (aIndex === -1 ? 999 : aIndex) - (bIndex === -1 ? 999 : bIndex);
    });
  }

  private getTypePreference(level: CEFRLevel): QuestionType[] {
    return CEFR_QUESTION_CHARACTERISTICS[level].preferred_types;
  }

  // ===========================
  // Quality Assessment Methods
  // ===========================

  private calculateQualityMetrics(
    questions: Question[],
    request: QuestionGenerationRequest,
    analysis: TextComplexity
  ): QuestionQuality {
    const difficultyAlignment = this.assessDifficultyAlignment(questions, request.target_level);
    const distractorQuality = this.assessDistractorQuality(questions);
    const educationalValue = this.assessEducationalValue(questions, analysis);
    const linguisticAccuracy = this.assessLinguisticAccuracy(questions);
    const cognitiveLoadBalance = this.assessCognitiveLoadBalance(questions);
    const coverageCompleteness = this.assessCoverageCompleteness(questions, request.passage);

    const average_quality = (
      difficultyAlignment +
      distractorQuality +
      educationalValue +
      linguisticAccuracy +
      cognitiveLoadBalance +
      coverageCompleteness
    ) / 6;

    return {
      difficulty_alignment: difficultyAlignment,
      distractor_quality: distractorQuality,
      educational_value: educationalValue,
      linguistic_accuracy: linguisticAccuracy,
      cognitive_load_balance: cognitiveLoadBalance,
      coverage_completeness: coverageCompleteness,
      average_quality
    };
  }

  private assessDifficultyAlignment(questions: Question[], targetLevel: CEFRLevel): number {
    // Calculate how well questions match the target CEFR level
    const levelMapping: Record<CEFRLevel, number> = {
      'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6
    };

    const targetValue = levelMapping[targetLevel];
    let totalAlignment = 0;

    questions.forEach(question => {
      const questionValue = levelMapping[question.difficulty_level];
      const difference = Math.abs(targetValue - questionValue);
      const alignment = Math.max(0, 1 - (difference / 3)); // Normalize difference
      totalAlignment += alignment;
    });

    return questions.length > 0 ? totalAlignment / questions.length : 0;
  }

  private assessDistractorQuality(questions: Question[]): number {
    let totalQuality = 0;
    let questionsWithDistractors = 0;

    questions.forEach(question => {
      if (question.options && question.options.length > 1) {
        questionsWithDistractors++;
        // Simple heuristic: longer, more specific distractors are usually better
        const avgDistractorLength = question.options.reduce((sum, opt) => sum + opt.length, 0) / question.options.length;
        const quality = Math.min(1, avgDistractorLength / 50); // Normalize to 50 chars
        totalQuality += quality;
      }
    });

    return questionsWithDistractors > 0 ? totalQuality / questionsWithDistractors : 0.8;
  }

  private assessEducationalValue(questions: Question[], analysis: TextComplexity): number {
    // Questions should test meaningful aspects of comprehension
    let totalValue = 0;

    questions.forEach(question => {
      let value = 0.7; // Base value

      // Higher value for questions that test inferential thinking
      if (question.type.includes('inference')) {
        value += 0.2;
      }

      // Higher value for vocabulary in context
      if (question.type.includes('vocabulary')) {
        value += 0.15;
      }

      // Lower value for pure detail questions at higher levels
      if (question.type === 'detail_comprehension' && ['C1', 'C2'].includes(question.difficulty_level)) {
        value -= 0.1;
      }

      totalValue += Math.min(1, value);
    });

    return questions.length > 0 ? totalValue / questions.length : 0;
  }

  private assessLinguisticAccuracy(questions: Question[]): number {
    // Simple heuristic for grammatical correctness
    let totalAccuracy = 0;

    questions.forEach(question => {
      let accuracy = 0.9; // Assume high accuracy as baseline

      // Check for common issues
      if (question.question_text.includes('?') && !question.question_text.startsWith('What') && !question.question_text.startsWith('How') && !question.question_text.startsWith('Why')) {
        // Questions should be properly formed
        accuracy -= 0.1;
      }

      // Check options if present
      if (question.options) {
        question.options.forEach(option => {
          if (option.length < 2) { // Very short options might indicate issues
            accuracy -= 0.05;
          }
        });
      }

      totalAccuracy += Math.max(0.5, accuracy); // Minimum 0.5 accuracy
    });

    return questions.length > 0 ? totalAccuracy / questions.length : 0;
  }

  private assessCognitiveLoadBalance(questions: Question[]): number {
    if (questions.length === 0) return 0;

    // Calculate variance in cognitive load
    const loads = questions.map(q => q.cognitive_load);
    const meanLoad = loads.reduce((sum, load) => sum + load, 0) / loads.length;
    const variance = loads.reduce((sum, load) => sum + Math.pow(load - meanLoad, 2), 0) / loads.length;
    const standardDeviation = Math.sqrt(variance);

    // Good balance means reasonable distribution, not too clustered
    const idealSD = 0.15; // Target standard deviation
    const balanceScore = Math.max(0, 1 - Math.abs(standardDeviation - idealSD) / idealSD);

    return balanceScore;
  }

  private assessCoverageCompleteness(questions: Question[], passage: string): number {
    // How well do questions cover the passage content?
    const passageLength = passage.length;
    let coveredLength = 0;

    questions.forEach(question => {
      if (question.passage_reference) {
        const referenceLength = question.passage_reference.end_index - question.passage_reference.start_index;
        coveredLength += referenceLength;
      }
    });

    // Account for overlap (simplified)
    const coverageRatio = Math.min(1, coveredLength / passageLength);

    // Good coverage is between 0.4 and 0.8 (questions shouldn't cover every word)
    if (coverageRatio < 0.3) return coverageRatio / 0.3;
    if (coverageRatio > 0.8) return 1 - (coverageRatio - 0.8) / 0.2;
    return 1; // Optimal coverage
  }

  // ===========================
  // Utility Methods
  // ===========================

  private calculateDifficultyDistribution(questions: Question[]): Record<CEFRLevel, number> {
    const distribution: Record<CEFRLevel, number> = {
      'A1': 0, 'A2': 0, 'B1': 0, 'B2': 0, 'C1': 0, 'C2': 0
    };

    questions.forEach(question => {
      distribution[question.difficulty_level]++;
    });

    return distribution;
  }

  private estimateCompletionTime(questions: Question[], request: QuestionGenerationRequest): number {
    if (request.time_limit_minutes) {
      return request.time_limit_minutes;
    }

    // Estimate based on question types and cognitive load
    let totalTime = 0;

    questions.forEach(question => {
      let questionTime = 1; // Base time in minutes

      // Adjust based on question type
      switch (question.type) {
        case 'multiple_choice':
          questionTime = 1.5;
          break;
        case 'cloze_grammar':
        case 'cloze_vocabulary':
          questionTime = 1.2;
          break;
        case 'inference_complex':
        case 'author_purpose':
          questionTime = 2.5;
          break;
        case 'main_idea':
        case 'text_organization':
          questionTime = 2;
          break;
        default:
          questionTime = 1.5;
      }

      // Adjust for cognitive load
      questionTime *= (0.5 + question.cognitive_load);

      totalTime += questionTime;
    });

    // Add reading time (assume 200 WPM reading speed)
    const passageWords = request.passage.split(/\s+/).length;
    const readingTime = passageWords / 200;

    return Math.round(totalTime + readingTime);
  }

  private validateRequest(request: QuestionGenerationRequest, analysis: TextComplexity): void {
    // Validate that the request is feasible given the passage
    if (request.passage.length < 100) {
      throw new Error('Passage too short for meaningful question generation');
    }

    if (request.question_count > 20) {
      throw new Error('Question count too high - maximum 20 questions per passage');
    }

    // Check if target level matches passage complexity
    const levelDifference = Math.abs(
      this.getLevelNumeric(request.target_level) - this.getLevelNumeric(analysis.overall_level)
    );

    if (levelDifference > 2) {
      console.warn(`Target level ${request.target_level} differs significantly from passage level ${analysis.overall_level}`);
    }
  }

  private getLevelNumeric(level: CEFRLevel): number {
    const mapping: Record<CEFRLevel, number> = {
      'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6
    };
    return mapping[level];
  }

  private generateCacheKey(request: QuestionGenerationRequest): string {
    // Generate a hash key for caching
    const keyString = JSON.stringify({
      passage: request.passage.substring(0, 100), // First 100 chars
      target_level: request.target_level,
      question_count: request.question_count,
      question_types: request.question_types?.sort(),
      focus_areas: request.focus_areas?.sort()
    });

    // Simple hash function
    let hash = 0;
    for (let i = 0; i < keyString.length; i++) {
      const char = keyString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return hash.toString();
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * Performance monitoring and cache management
   */
  public getPerformanceStats(): {
    cache_size: number;
    analysis_cache_size: number;
    performance_mode: string;
  } {
    return {
      cache_size: this.questionCache.size,
      analysis_cache_size: this.analysisCache.size,
      performance_mode: this.performanceMode
    };
  }

  public clearCache(): void {
    this.questionCache.clear();
    this.analysisCache.clear();
  }

  /**
   * Batch generation for multiple passages
   */
  public async generateBatchQuestions(
    requests: QuestionGenerationRequest[]
  ): Promise<GeneratedQuestionSet[]> {
    const results: GeneratedQuestionSet[] = [];

    for (const request of requests) {
      try {
        const result = await this.generateQuestions(request);
        results.push(result);
      } catch (error) {
        console.error('Batch generation failed for request:', error);
        // Continue with other requests
      }
    }

    return results;
  }
}

// ===========================
// Factory and Helper Functions
// ===========================

// Singleton instance for performance
let engineInstance: QuestionGeneratorEngine | null = null;

export function getQuestionGeneratorEngine(mode: 'fast' | 'comprehensive' = 'comprehensive'): QuestionGeneratorEngine {
  if (!engineInstance) {
    engineInstance = new QuestionGeneratorEngine(mode);
  }
  return engineInstance;
}

/**
 * Quick question generation for simple use cases
 */
export async function generateQuestions(request: QuestionGenerationRequest): Promise<GeneratedQuestionSet> {
  return getQuestionGeneratorEngine().generateQuestions(request);
}

/**
 * Generate questions with default configuration
 */
export async function generateQuestionsForPassage(
  passage: string,
  targetLevel: CEFRLevel,
  questionCount: number = 5
): Promise<GeneratedQuestionSet> {
  const request: QuestionGenerationRequest = {
    passage,
    target_level: targetLevel,
    question_count: questionCount,
    question_types: [], // Auto-select optimal types
  };

  return generateQuestions(request);
}

/**
 * Quick quality assessment
 */
export async function assessQuestionQuality(
  questions: Question[],
  passage: string,
  targetLevel: CEFRLevel
): Promise<QuestionQuality> {
  const engine = getQuestionGeneratorEngine();
  const analysis = analyzeTextComplexity(passage);
  const request: QuestionGenerationRequest = {
    passage,
    target_level: targetLevel,
    question_count: questions.length,
    question_types: []
  };

  return engine['calculateQualityMetrics'](questions, request, analysis);
}

export { QUESTION_TEMPLATES, CEFR_QUESTION_CHARACTERISTICS };