/**
 * Advanced Text Complexity Analysis Engine for CEFR-Aligned Reading Assessment
 *
 * This engine provides sophisticated text analysis with multi-dimensional complexity scoring
 * aligned to Common European Framework of Reference (CEFR) levels A1-C2.
 *
 * Based on computational linguistics research and language acquisition theory.
 */

// ===========================
// Core Type Definitions
// ===========================

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface TextComplexity {
  overall_level: CEFRLevel;
  confidence: number; // 0.0-1.0
  complexity_score: number; // 0.0-1.0 (normalized across CEFR levels)
  dimensions: {
    lexical: number; // Word-level complexity
    syntactic: number; // Sentence structure complexity
    semantic: number; // Meaning and abstraction complexity
    discourse: number; // Text coherence and organization
  };
  metrics: ComplexityMetrics;
  recommendations?: string[];
}

export interface ComplexityMetrics {
  // Lexical metrics
  vocabulary_difficulty: number;
  academic_word_ratio: number;
  rare_word_ratio: number;
  average_word_length: number;

  // Syntactic metrics
  average_sentence_length: number;
  clause_density: number;
  syntactic_complexity_index: number;
  passive_voice_ratio: number;

  // Semantic metrics
  abstract_concept_ratio: number;
  inference_requirement: number;
  conceptual_density: number;

  // Discourse metrics
  cohesion_score: number;
  discourse_marker_density: number;
  paragraph_coherence: number;
}

export interface CEFRCharacteristics {
  level: CEFRLevel;
  vocabulary_size: number;
  common_structures: string[];
  complexity_range: [number, number]; // [min, max] complexity scores
  description: string;
}

// ===========================
// CEFR Level Definitions
// ===========================

const CEFR_CHARACTERISTICS: Record<CEFRLevel, CEFRCharacteristics> = {
  A1: {
    level: 'A1',
    vocabulary_size: 1000,
    common_structures: ['simple present', 'basic adjectives', 'present continuous for now'],
    complexity_range: [0.0, 0.16],
    description: 'Basic everyday expressions and simple phrases'
  },
  A2: {
    level: 'A2',
    vocabulary_size: 2000,
    common_structures: ['past tense', 'future with going to', 'comparatives', 'present perfect for experience'],
    complexity_range: [0.17, 0.33],
    description: 'Familiar matters and immediate needs'
  },
  B1: {
    level: 'B1',
    vocabulary_size: 3000,
    common_structures: ['complex sentences', 'conditional', 'passive voice basic', 'reported speech'],
    complexity_range: [0.34, 0.50],
    description: 'Main points of clear standard input on familiar matters'
  },
  B2: {
    level: 'B2',
    vocabulary_size: 5000,
    common_structures: ['advanced conditionals', 'subjunctive', 'complex passive', 'advanced conjunctions'],
    complexity_range: [0.51, 0.67],
    description: 'Complex texts on concrete and abstract topics'
  },
  C1: {
    level: 'C1',
    vocabulary_size: 8000,
    common_structures: ['sophisticated structures', 'implicit meanings', 'advanced discourse markers'],
    complexity_range: [0.68, 0.84],
    description: 'Wide range of demanding texts with implicit meaning'
  },
  C2: {
    level: 'C2',
    vocabulary_size: 12000,
    common_structures: ['native-like complexity', 'cultural references', 'sophisticated reasoning'],
    complexity_range: [0.85, 1.0],
    description: 'Virtually everything heard or read with ease'
  }
};

// ===========================
// Linguistic Data
// ===========================

// Most frequent English words by CEFR level (simplified version)
const CEFR_VOCABULARY: Record<CEFRLevel, Set<string>> = {
  A1: new Set([
    // Core 1000 words
    'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with',
    'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she',
    'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so', 'up', 'out', 'if',
    'about', 'who', 'get', 'which', 'go', 'me', 'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him',
    'know', 'take', 'people', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see', 'other', 'than',
    'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back', 'after', 'use', 'two',
    'how', 'our', 'work', 'first', 'well', 'way', 'even', 'new', 'want', 'because', 'any', 'these', 'give',
    'day', 'most', 'us', 'is', 'water', 'long', 'find', 'here', 'thing', 'great', 'man', 'where', 'much',
    'too', 'very', 'still', 'should', 'around', 'house', 'right', 'try', 'again', 'thought', 'away', 'far'
  ]),
  A2: new Set([
    // Additional 1000 words for A2 level
    'under', 'might', 'story', 'left', 'never', 'saw', 'few', 'may', 'put', 'end', 'why', 'let', 'something',
    'turn', 'every', 'start', 'hand', 'high', 'keep', 'last', 'move', 'own', 'place', 'old', 'follow',
    'live', 'seem', 'help', 'talk', 'where', 'turn', 'ask', 'went', 'men', 'read', 'need', 'land', 'different',
    'home', 'small', 'large', 'next', 'hard', 'open', 'example', 'begin', 'life', 'always', 'those', 'both',
    'paper', 'together', 'got', 'group', 'often', 'run', 'important', 'until', 'children', 'side', 'feet'
  ]),
  B1: new Set([
    // Additional vocabulary for B1
    'interest', 'develop', 'receive', 'return', 'building', 'determine', 'light', 'happen', 'carry', 'break',
    'hope', 'case', 'piece', 'told', 'usually', 'didn', 'friends', 'easy', 'heard', 'order', 'red', 'door',
    'sure', 'become', 'top', 'ship', 'area', 'half', 'rock', 'fire', 'south', 'problem', 'piece', 'told',
    'knew', 'pass', 'since', 'whole', 'king', 'space', 'heard', 'best', 'hour', 'better', 'during', 'hundred'
  ]),
  B2: new Set([
    // More sophisticated vocabulary
    'individual', 'community', 'particular', 'environment', 'society', 'experience', 'organization', 'available',
    'technology', 'economy', 'relationship', 'opportunity', 'situation', 'development', 'responsibility',
    'communication', 'management', 'achievement', 'requirement', 'traditional', 'professional', 'successful',
    'significant', 'appropriate', 'commercial', 'financial', 'educational', 'industrial', 'cultural'
  ]),
  C1: new Set([
    // Advanced academic and sophisticated vocabulary
    'sophisticated', 'comprehensive', 'contemporary', 'fundamental', 'substantial', 'implementation', 'infrastructure',
    'methodology', 'phenomenon', 'hypothesis', 'correlation', 'terminology', 'theoretical', 'empirical',
    'substantial', 'proportional', 'conceptual', 'analytical', 'systematic', 'qualitative', 'quantitative',
    'implications', 'dimensions', 'framework', 'paradigm', 'synthesis', 'differentiation', 'integration'
  ]),
  C2: new Set([
    // Native-level sophisticated vocabulary
    'connoisseur', 'quintessential', 'ubiquitous', 'epitome', 'juxtaposition', 'dichotomy', 'anomaly',
    'plethora', 'myriad', 'nuanced', 'intrinsic', 'inherent', 'pervasive', 'prevalent', 'contingent',
    'tentative', 'provisional', 'ambiguous', 'contentious', 'controversial', 'compelling', 'persuasive'
  ])
};

// Academic Word List (AWL) - subset for performance
const ACADEMIC_WORDS = new Set([
  'analyze', 'approach', 'area', 'assess', 'assume', 'authority', 'available', 'benefit', 'concept', 'consist',
  'constitute', 'context', 'contract', 'create', 'data', 'definition', 'derive', 'distribute', 'economy',
  'environment', 'establish', 'estimate', 'evaluate', 'evidence', 'export', 'factor', 'finance', 'formula',
  'function', 'identify', 'income', 'indicate', 'individual', 'interpret', 'involve', 'issue', 'labor',
  'legal', 'legislate', 'major', 'method', 'occur', 'percent', 'period', 'policy', 'principle', 'proceed',
  'process', 'require', 'research', 'respond', 'role', 'section', 'significant', 'similar', 'source',
  'specific', 'structure', 'theory', 'vary'
]);

// Discourse markers by complexity level
const DISCOURSE_MARKERS: Record<string, number> = {
  // Basic connectors (low complexity)
  'and': 0.1, 'but': 0.1, 'so': 0.1, 'because': 0.2, 'then': 0.1, 'first': 0.2, 'also': 0.2,

  // Intermediate connectors
  'however': 0.4, 'therefore': 0.4, 'furthermore': 0.5, 'moreover': 0.5, 'although': 0.4,
  'despite': 0.5, 'whereas': 0.5, 'consequently': 0.6,

  // Advanced connectors
  'nevertheless': 0.7, 'notwithstanding': 0.8, 'conversely': 0.7, 'subsequently': 0.7,
  'meanwhile': 0.6, 'thereby': 0.7, 'hence': 0.6, 'thus': 0.5
};

// ===========================
// Text Complexity Engine
// ===========================

export class TextComplexityEngine {
  private wordFrequencyCache = new Map<string, number>();
  private analysisCache = new Map<string, TextComplexity>();

  constructor() {
    this.initializeWordFrequencies();
  }

  /**
   * Main analysis method - analyzes text and returns CEFR-aligned complexity assessment
   */
  public analyzeComplexity(text: string): TextComplexity {
    // Check cache first for performance
    const cacheKey = this.getCacheKey(text);
    if (this.analysisCache.has(cacheKey)) {
      return this.analysisCache.get(cacheKey)!;
    }

    // Handle empty or very short text
    if (!text || text.trim().length === 0) {
      return this.getMinimalComplexityResult();
    }

    // Preprocess text
    const processedText = this.preprocessText(text);
    const tokens = this.tokenize(processedText);
    const sentences = this.segmentSentences(processedText);

    // Handle minimal text cases
    if (tokens.length === 0) {
      return this.getMinimalComplexityResult();
    }

    // Calculate all complexity dimensions
    const lexicalComplexity = this.calculateLexicalComplexity(tokens);
    const syntacticComplexity = this.calculateSyntacticComplexity(sentences, tokens);
    const semanticComplexity = this.calculateSemanticComplexity(tokens, sentences);
    const discourseComplexity = this.calculateDiscourseComplexity(processedText, sentences);

    // Aggregate metrics
    const metrics: ComplexityMetrics = {
      // Lexical
      vocabulary_difficulty: lexicalComplexity.vocabularyDifficulty,
      academic_word_ratio: lexicalComplexity.academicWordRatio,
      rare_word_ratio: lexicalComplexity.rareWordRatio,
      average_word_length: lexicalComplexity.averageWordLength,

      // Syntactic
      average_sentence_length: syntacticComplexity.averageSentenceLength,
      clause_density: syntacticComplexity.clauseDensity,
      syntactic_complexity_index: syntacticComplexity.complexityIndex,
      passive_voice_ratio: syntacticComplexity.passiveVoiceRatio,

      // Semantic
      abstract_concept_ratio: semanticComplexity.abstractConceptRatio,
      inference_requirement: semanticComplexity.inferenceRequirement,
      conceptual_density: semanticComplexity.conceptualDensity,

      // Discourse
      cohesion_score: discourseComplexity.cohesionScore,
      discourse_marker_density: discourseComplexity.discourseMarkerDensity,
      paragraph_coherence: discourseComplexity.paragraphCoherence
    };

    // Calculate weighted overall complexity score
    const dimensions = {
      lexical: this.normalizeDimension(lexicalComplexity.overallScore, 'lexical'),
      syntactic: this.normalizeDimension(syntacticComplexity.overallScore, 'syntactic'),
      semantic: this.normalizeDimension(semanticComplexity.overallScore, 'semantic'),
      discourse: this.normalizeDimension(discourseComplexity.overallScore, 'discourse')
    };

    // Weighted combination (based on CEFR research) - recalibrated for better accuracy
    const complexity_score = (
      dimensions.lexical * 0.40 +      // Vocabulary is crucial for CEFR
      dimensions.syntactic * 0.30 +    // Grammar complexity
      dimensions.semantic * 0.20 +     // Meaning complexity
      dimensions.discourse * 0.10      // Text organization
    );

    // Determine CEFR level and confidence
    const { level: overall_level, confidence } = this.determineCEFRLevel(complexity_score, dimensions);

    // Generate recommendations
    const recommendations = this.generateRecommendations(complexity_score, dimensions, overall_level);

    const result: TextComplexity = {
      overall_level,
      confidence,
      complexity_score,
      dimensions,
      metrics,
      recommendations
    };

    // Cache result
    this.analysisCache.set(cacheKey, result);

    return result;
  }

  /**
   * Adaptive suggestion system for text modification
   */
  public suggestModifications(text: string, targetLevel: CEFRLevel): string[] {
    const current = this.analyzeComplexity(text);
    const target = CEFR_CHARACTERISTICS[targetLevel];
    const suggestions: string[] = [];

    const currentScore = current.complexity_score;
    const targetRange = target.complexity_range;
    const targetScore = (targetRange[0] + targetRange[1]) / 2;

    if (currentScore > targetRange[1]) {
      // Text is too complex, suggest simplification
      if (current.dimensions.lexical > 0.6) {
        suggestions.push(`Replace complex vocabulary with simpler alternatives (vocabulary level: ${current.dimensions.lexical.toFixed(2)})`);
      }
      if (current.dimensions.syntactic > 0.6) {
        suggestions.push(`Break down long sentences into shorter ones (avg sentence length: ${current.metrics.average_sentence_length.toFixed(1)} words)`);
      }
      if (current.dimensions.semantic > 0.6) {
        suggestions.push(`Reduce abstract concepts and add more concrete examples`);
      }
    } else if (currentScore < targetRange[0]) {
      // Text is too simple, suggest complexity increase
      if (current.dimensions.lexical < 0.4) {
        suggestions.push(`Use more sophisticated vocabulary appropriate for ${targetLevel} level`);
      }
      if (current.dimensions.syntactic < 0.4) {
        suggestions.push(`Add more complex sentence structures and subordinate clauses`);
      }
      if (current.dimensions.semantic < 0.4) {
        suggestions.push(`Introduce more abstract concepts and inferential reasoning`);
      }
    }

    return suggestions;
  }

  // ===========================
  // Text Preprocessing
  // ===========================

  private preprocessText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s\.\!\?\;\:\,\-]/g, ' ') // Remove special chars except punctuation
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  private tokenize(text: string): string[] {
    return text
      .split(/\s+/)
      .map(token => token.replace(/[^\w]/g, ''))
      .filter(token => token.length > 0);
  }

  private segmentSentences(text: string): string[] {
    return text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  // ===========================
  // Lexical Complexity Analysis
  // ===========================

  private calculateLexicalComplexity(tokens: string[]): {
    vocabularyDifficulty: number;
    academicWordRatio: number;
    rareWordRatio: number;
    averageWordLength: number;
    overallScore: number;
  } {
    if (tokens.length === 0) return this.getDefaultLexicalComplexity();

    const vocabularyDifficulty = this.calculateVocabularyDifficulty(tokens);
    const academicWordRatio = this.calculateAcademicWordRatio(tokens);
    const rareWordRatio = this.calculateRareWordRatio(tokens);
    const averageWordLength = tokens.reduce((sum, token) => sum + token.length, 0) / tokens.length;

    // Weighted lexical complexity score
    const overallScore = (
      vocabularyDifficulty * 0.4 +
      academicWordRatio * 0.25 +
      rareWordRatio * 0.25 +
      Math.min(averageWordLength / 8, 1) * 0.1 // Normalize word length
    );

    return {
      vocabularyDifficulty,
      academicWordRatio,
      rareWordRatio,
      averageWordLength,
      overallScore
    };
  }

  private calculateVocabularyDifficulty(tokens: string[]): number {
    let totalDifficulty = 0;
    let validTokens = 0;

    for (const token of tokens) {
      const difficulty = this.getWordDifficulty(token);
      if (difficulty >= 0) {
        totalDifficulty += difficulty;
        validTokens++;
      }
    }

    return validTokens > 0 ? totalDifficulty / validTokens : 0;
  }

  private getWordDifficulty(word: string): number {
    // Check CEFR levels (lower levels = easier = lower score)
    if (CEFR_VOCABULARY.A1.has(word)) return 0.05;
    if (CEFR_VOCABULARY.A2.has(word)) return 0.15;
    if (CEFR_VOCABULARY.B1.has(word)) return 0.35;
    if (CEFR_VOCABULARY.B2.has(word)) return 0.55;
    if (CEFR_VOCABULARY.C1.has(word)) return 0.75;
    if (CEFR_VOCABULARY.C2.has(word)) return 0.95;

    // Unknown words are considered moderately difficult
    return 0.60;
  }

  private calculateAcademicWordRatio(tokens: string[]): number {
    const academicCount = tokens.filter(token => ACADEMIC_WORDS.has(token)).length;
    return tokens.length > 0 ? academicCount / tokens.length : 0;
  }

  private calculateRareWordRatio(tokens: string[]): number {
    const rareCount = tokens.filter(token => {
      return !CEFR_VOCABULARY.A1.has(token) &&
             !CEFR_VOCABULARY.A2.has(token) &&
             !CEFR_VOCABULARY.B1.has(token);
    }).length;
    return tokens.length > 0 ? rareCount / tokens.length : 0;
  }

  // ===========================
  // Syntactic Complexity Analysis
  // ===========================

  private calculateSyntacticComplexity(sentences: string[], tokens: string[]): {
    averageSentenceLength: number;
    clauseDensity: number;
    complexityIndex: number;
    passiveVoiceRatio: number;
    overallScore: number;
  } {
    if (sentences.length === 0) return this.getDefaultSyntacticComplexity();

    const averageSentenceLength = tokens.length / sentences.length;
    const clauseDensity = this.calculateClauseDensity(sentences);
    const complexityIndex = this.calculateSyntacticComplexityIndex(sentences);
    const passiveVoiceRatio = this.calculatePassiveVoiceRatio(sentences);

    const overallScore = (
      Math.min(averageSentenceLength / 25, 1) * 0.3 +  // Normalize to max 25 words
      clauseDensity * 0.3 +
      complexityIndex * 0.3 +
      passiveVoiceRatio * 0.1
    );

    return {
      averageSentenceLength,
      clauseDensity,
      complexityIndex,
      passiveVoiceRatio,
      overallScore
    };
  }

  private calculateClauseDensity(sentences: string[]): number {
    const clauseMarkers = ['that', 'which', 'who', 'where', 'when', 'while', 'although', 'because', 'since', 'if'];
    let totalClauses = 0;

    for (const sentence of sentences) {
      let clauses = 1; // Every sentence has at least one clause
      for (const marker of clauseMarkers) {
        const regex = new RegExp(`\\b${marker}\\b`, 'gi');
        const matches = sentence.match(regex);
        if (matches) {
          clauses += matches.length;
        }
      }
      totalClauses += clauses;
    }

    return sentences.length > 0 ? (totalClauses / sentences.length - 1) / 3 : 0; // Normalize (subtract 1 for main clause, divide by expected max)
  }

  private calculateSyntacticComplexityIndex(sentences: string[]): number {
    // Complex syntactic patterns
    const patterns = [
      /\bwho\b.*\b(was|were|is|are)\b/gi,  // Relative clauses
      /\b(although|though|even though)\b/gi, // Concessive clauses
      /\b(if|unless|provided that)\b/gi,   // Conditional clauses
      /\b(before|after|while|when|since)\b/gi, // Temporal clauses
      /\b(because|since|as)\b/gi,          // Causal clauses
      /\b(so that|in order to)\b/gi        // Purpose clauses
    ];

    let complexityScore = 0;
    for (const sentence of sentences) {
      for (const pattern of patterns) {
        const matches = sentence.match(pattern);
        if (matches) {
          complexityScore += matches.length * 0.1;
        }
      }
    }

    return Math.min(complexityScore / sentences.length, 1);
  }

  private calculatePassiveVoiceRatio(sentences: string[]): number {
    const passivePattern = /\b(was|were|is|are|been|be)\s+\w+ed\b/gi;
    let passiveCount = 0;

    for (const sentence of sentences) {
      const matches = sentence.match(passivePattern);
      if (matches) {
        passiveCount += matches.length;
      }
    }

    return sentences.length > 0 ? passiveCount / sentences.length : 0;
  }

  // ===========================
  // Semantic Complexity Analysis
  // ===========================

  private calculateSemanticComplexity(tokens: string[], sentences: string[]): {
    abstractConceptRatio: number;
    inferenceRequirement: number;
    conceptualDensity: number;
    overallScore: number;
  } {
    const abstractConceptRatio = this.calculateAbstractConceptRatio(tokens);
    const inferenceRequirement = this.calculateInferenceRequirement(sentences);
    const conceptualDensity = this.calculateConceptualDensity(tokens);

    const overallScore = (
      abstractConceptRatio * 0.4 +
      inferenceRequirement * 0.35 +
      conceptualDensity * 0.25
    );

    return {
      abstractConceptRatio,
      inferenceRequirement,
      conceptualDensity,
      overallScore
    };
  }

  private calculateAbstractConceptRatio(tokens: string[]): number {
    // Words indicating abstract concepts
    const abstractWords = new Set([
      'concept', 'theory', 'principle', 'abstract', 'notion', 'idea', 'philosophy',
      'ideology', 'paradigm', 'framework', 'methodology', 'approach', 'perspective',
      'hypothesis', 'assumption', 'belief', 'value', 'virtue', 'quality', 'characteristic',
      'relationship', 'connection', 'correlation', 'causation', 'implication', 'consequence'
    ]);

    const abstractCount = tokens.filter(token => abstractWords.has(token)).length;
    return tokens.length > 0 ? abstractCount / tokens.length : 0;
  }

  private calculateInferenceRequirement(sentences: string[]): number {
    // Patterns that require inferential reasoning
    const inferencePatterns = [
      /\b(implies|suggests|indicates|demonstrates|reveals)\b/gi,
      /\b(therefore|thus|consequently|hence)\b/gi,
      /\b(appears|seems|likely|probably)\b/gi,
      /\b(assumption|presumably|apparently)\b/gi
    ];

    let inferenceScore = 0;
    for (const sentence of sentences) {
      for (const pattern of inferencePatterns) {
        const matches = sentence.match(pattern);
        if (matches) {
          inferenceScore += matches.length * 0.1;
        }
      }
    }

    return Math.min(inferenceScore / sentences.length, 1);
  }

  private calculateConceptualDensity(tokens: string[]): number {
    // Count content words vs function words
    const functionWords = new Set([
      'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with',
      'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we', 'she', 'or', 'an',
      'will', 'my', 'one', 'all', 'would', 'there', 'their'
    ]);

    const contentWords = tokens.filter(token => !functionWords.has(token));
    return tokens.length > 0 ? contentWords.length / tokens.length : 0;
  }

  // ===========================
  // Discourse Complexity Analysis
  // ===========================

  private calculateDiscourseComplexity(text: string, sentences: string[]): {
    cohesionScore: number;
    discourseMarkerDensity: number;
    paragraphCoherence: number;
    overallScore: number;
  } {
    const cohesionScore = this.calculateCohesionScore(sentences);
    const discourseMarkerDensity = this.calculateDiscourseMarkerDensity(text);
    const paragraphCoherence = this.calculateParagraphCoherence(text);

    const overallScore = (
      cohesionScore * 0.4 +
      discourseMarkerDensity * 0.35 +
      paragraphCoherence * 0.25
    );

    return {
      cohesionScore,
      discourseMarkerDensity,
      paragraphCoherence,
      overallScore
    };
  }

  private calculateCohesionScore(sentences: string[]): number {
    // Simple cohesion metric based on pronoun usage and repetition
    const pronouns = ['he', 'she', 'it', 'they', 'this', 'that', 'these', 'those'];
    let cohesionElements = 0;

    for (const sentence of sentences) {
      const words = sentence.split(/\s+/);
      for (const word of words) {
        if (pronouns.includes(word.toLowerCase())) {
          cohesionElements++;
        }
      }
    }

    const totalWords = sentences.join(' ').split(/\s+/).length;
    return totalWords > 0 ? cohesionElements / totalWords : 0;
  }

  private calculateDiscourseMarkerDensity(text: string): number {
    let markerScore = 0;
    let markerCount = 0;

    for (const [marker, complexity] of Object.entries(DISCOURSE_MARKERS)) {
      const regex = new RegExp(`\\b${marker}\\b`, 'gi');
      const matches = text.match(regex);
      if (matches) {
        markerScore += matches.length * complexity;
        markerCount += matches.length;
      }
    }

    const wordCount = text.split(/\s+/).length;
    return wordCount > 0 ? markerScore / wordCount : 0;
  }

  private calculateParagraphCoherence(text: string): number {
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
    if (paragraphs.length <= 1) return 0.5; // Single paragraph gets medium score

    // Simple coherence measure: paragraph length consistency
    const lengths = paragraphs.map(p => p.split(/\s+/).length);
    const avgLength = lengths.reduce((sum, len) => sum + len, 0) / lengths.length;
    const variance = lengths.reduce((sum, len) => sum + Math.pow(len - avgLength, 2), 0) / lengths.length;
    const coefficient = Math.sqrt(variance) / avgLength;

    // Lower coefficient of variation = better coherence
    return Math.max(0, 1 - coefficient);
  }

  // ===========================
  // CEFR Level Determination
  // ===========================

  private determineCEFRLevel(complexityScore: number, dimensions: any): { level: CEFRLevel; confidence: number } {
    // Find the CEFR level that best matches the complexity score
    const levels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    let bestMatch: CEFRLevel = 'A1';
    let bestDistance = Infinity;

    for (const level of levels) {
      const range = CEFR_CHARACTERISTICS[level].complexity_range;
      const center = (range[0] + range[1]) / 2;
      const distance = Math.abs(complexityScore - center);

      if (distance < bestDistance) {
        bestDistance = distance;
        bestMatch = level;
      }
    }

    // Calculate confidence based on how well the score fits within the range
    const range = CEFR_CHARACTERISTICS[bestMatch].complexity_range;
    const rangeWidth = range[1] - range[0];
    const distanceFromCenter = Math.abs(complexityScore - (range[0] + range[1]) / 2);
    const confidence = Math.max(0.5, 1 - (distanceFromCenter / (rangeWidth / 2)));

    return { level: bestMatch, confidence };
  }

  // ===========================
  // Recommendation System
  // ===========================

  private generateRecommendations(
    complexityScore: number,
    dimensions: any,
    currentLevel: CEFRLevel
  ): string[] {
    const recommendations: string[] = [];

    // Dimension-specific recommendations
    if (dimensions.lexical > 0.8) {
      recommendations.push("Consider using simpler vocabulary to improve accessibility");
    } else if (dimensions.lexical < 0.3) {
      recommendations.push("Text could benefit from more sophisticated vocabulary");
    }

    if (dimensions.syntactic > 0.8) {
      recommendations.push("Break down complex sentences for better readability");
    } else if (dimensions.syntactic < 0.3) {
      recommendations.push("Add more varied sentence structures");
    }

    if (dimensions.semantic > 0.8) {
      recommendations.push("Provide more concrete examples to support abstract concepts");
    }

    if (dimensions.discourse < 0.3) {
      recommendations.push("Add more connecting words and phrases to improve text flow");
    }

    // Level-specific recommendations
    const currentIndex = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].indexOf(currentLevel);
    if (currentIndex < 3) { // A1-B1
      recommendations.push("Focus on clear, simple language with familiar vocabulary");
    } else if (currentIndex >= 4) { // C1-C2
      recommendations.push("Text demonstrates sophisticated language use appropriate for advanced learners");
    }

    return recommendations.slice(0, 5); // Limit to 5 recommendations
  }

  // ===========================
  // Utility Methods
  // ===========================

  private normalizeDimension(score: number, dimension: string): number {
    // Normalize scores to 0-1 range based on dimension characteristics
    const clampedScore = Math.max(0, Math.min(1, score));
    return clampedScore;
  }

  private getCacheKey(text: string): string {
    // Simple hash function for caching
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString();
  }

  private initializeWordFrequencies(): void {
    // Initialize with basic frequency data
    // In a production system, this would load from a comprehensive frequency database
  }

  private getDefaultLexicalComplexity() {
    return {
      vocabularyDifficulty: 0,
      academicWordRatio: 0,
      rareWordRatio: 0,
      averageWordLength: 0,
      overallScore: 0
    };
  }

  private getDefaultSyntacticComplexity() {
    return {
      averageSentenceLength: 0,
      clauseDensity: 0,
      complexityIndex: 0,
      passiveVoiceRatio: 0,
      overallScore: 0
    };
  }

  private getMinimalComplexityResult(): TextComplexity {
    return {
      overall_level: 'A1',
      confidence: 0.5,
      complexity_score: 0,
      dimensions: {
        lexical: 0,
        syntactic: 0,
        semantic: 0,
        discourse: 0
      },
      metrics: {
        vocabulary_difficulty: 0,
        academic_word_ratio: 0,
        rare_word_ratio: 0,
        average_word_length: 0,
        average_sentence_length: 0,
        clause_density: 0,
        syntactic_complexity_index: 0,
        passive_voice_ratio: 0,
        abstract_concept_ratio: 0,
        inference_requirement: 0,
        conceptual_density: 0,
        cohesion_score: 0,
        discourse_marker_density: 0,
        paragraph_coherence: 0
      },
      recommendations: ["Add more content for meaningful analysis"]
    };
  }

  /**
   * Batch processing for multiple texts
   */
  public analyzeBatch(texts: string[]): TextComplexity[] {
    return texts.map(text => this.analyzeComplexity(text));
  }

  /**
   * Performance monitoring
   */
  public getPerformanceStats(): { cacheSize: number; analysisCount: number } {
    return {
      cacheSize: this.analysisCache.size,
      analysisCount: this.analysisCache.size // Simplified metric
    };
  }

  /**
   * Clear cache for memory management
   */
  public clearCache(): void {
    this.analysisCache.clear();
    this.wordFrequencyCache.clear();
  }
}

// ===========================
// Factory and Helper Functions
// ===========================

// Singleton instance for performance
let engineInstance: TextComplexityEngine | null = null;

export function getTextComplexityEngine(): TextComplexityEngine {
  if (!engineInstance) {
    engineInstance = new TextComplexityEngine();
  }
  return engineInstance;
}

/**
 * Quick analysis function for simple use cases
 */
export function analyzeTextComplexity(text: string): TextComplexity {
  return getTextComplexityEngine().analyzeComplexity(text);
}

/**
 * Quick CEFR level determination
 */
export function getCEFRLevel(text: string): CEFRLevel {
  return analyzeTextComplexity(text).overall_level;
}

/**
 * Batch processing helper
 */
export function analyzeMultipleTexts(texts: string[]): TextComplexity[] {
  return getTextComplexityEngine().analyzeBatch(texts);
}

export { CEFR_CHARACTERISTICS };