import type { NLPMetrics } from './realtimeSubscriptionMinimal';

export interface AdaptiveRule {
  id: string;
  name: string;
  condition: (metrics: NLPMetrics, context?: any) => boolean;
  action: string; // XState event to send
  payload?: any;
  priority: number;
  description: string;
}

export interface AdaptiveItem {
  id: string;
  type: 'synonym_nudge' | 'vocabulary_expansion' | 'fluency_practice' | 'complexity_boost';
  content: any;
  reason: string;
}

// Define adaptive rules based on NLP metrics
export const adaptiveRules: AdaptiveRule[] = [
  {
    id: 'low_ttr',
    name: 'Low Vocabulary Diversity',
    description: 'Trigger synonym nudge when TTR < 0.35',
    condition: (metrics) => metrics.ttr < 0.35,
    action: 'TRIGGER_SYNONYM_NUDGE',
    priority: 10,
    payload: { reason: 'Low vocabulary diversity detected' }
  },
  {
    id: 'word_repetition',
    name: 'Excessive Word Repetition',
    description: 'Detect when a word is repeated more than 3 times',
    condition: (metrics) => {
      const highFreqWords = Object.entries(metrics.word_frequency || {})
        .filter(([word, freq]) => freq > 3 && !isCommonWord(word));
      return highFreqWords.length > 0;
    },
    action: 'TRIGGER_SYNONYM_NUDGE',
    priority: 9,
    payload: { reason: 'Repeated words detected' }
  },
  {
    id: 'good_repetition',
    name: 'Good Word Repetition',
    description: 'Special case for repeating "good" multiple times',
    condition: (metrics) => {
      const goodCount = metrics.word_frequency?.['good'] || 0;
      return goodCount >= 3;
    },
    action: 'TRIGGER_GOOD_SYNONYMS',
    priority: 11,
    payload: {
      reason: 'You used "good" multiple times',
      targetWord: 'good',
      suggestions: ['excellent', 'great', 'wonderful', 'fantastic', 'superb']
    }
  },
  {
    id: 'very_repetition',
    name: 'Very Overuse',
    description: 'Detect overuse of intensifier "very"',
    condition: (metrics) => {
      const veryCount = metrics.word_frequency?.['very'] || 0;
      return veryCount >= 4;
    },
    action: 'TRIGGER_INTENSIFIER_ALTERNATIVES',
    priority: 8,
    payload: {
      reason: 'Consider stronger adjectives instead of "very"',
      examples: {
        'very good': 'excellent',
        'very bad': 'terrible',
        'very big': 'enormous',
        'very small': 'tiny'
      }
    }
  },
  {
    id: 'high_pause_ratio',
    name: 'High Pause Ratio',
    description: 'Too many pauses in speech',
    condition: (metrics) => (metrics.pause_ratio || 0) > 0.5,
    action: 'TRIGGER_FLUENCY_PRACTICE',
    priority: 7,
    payload: { reason: 'High pause ratio detected - practice fluency' }
  },
  {
    id: 'low_wpm',
    name: 'Low Speaking Rate',
    description: 'Speaking too slowly',
    condition: (metrics) => (metrics.wpm || 150) < 100,
    action: 'TRIGGER_SPEED_PRACTICE',
    priority: 6,
    payload: { reason: 'Speaking rate is below optimal range' }
  },
  {
    id: 'low_complexity',
    name: 'Simple Language',
    description: 'Using very simple vocabulary',
    condition: (metrics) => {
      const complexityScore = metrics.complexity_score || 0;
      return complexityScore < 0.3 && metrics.ttr > 0.5; // Good diversity but simple words
    },
    action: 'TRIGGER_COMPLEXITY_BOOST',
    priority: 5,
    payload: { reason: 'Try using more sophisticated vocabulary' }
  }
];

// Common words to ignore in repetition detection
const commonWords = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have',
  'i', 'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you',
  'do', 'at', 'this', 'but', 'his', 'by', 'from', 'is', 'was',
  'are', 'been', 'has', 'had', 'were', 'said', 'did', 'will',
  'would', 'could', 'should', 'may', 'might', 'must', 'can',
  'am', 'an', 'or', 'if', 'so', 'what', 'there', 'their', 'we',
  'they', 'them', 'than', 'she', 'her', 'him', 'my', 'me'
]);

function isCommonWord(word: string): boolean {
  return commonWords.has(word.toLowerCase());
}

/**
 * Evaluate all rules and return triggered actions
 */
export function evaluateRules(
  metrics: NLPMetrics,
  context?: any
): AdaptiveRule[] {
  const triggeredRules = adaptiveRules
    .filter(rule => rule.condition(metrics, context))
    .sort((a, b) => b.priority - a.priority);

  return triggeredRules;
}

/**
 * Get the highest priority rule
 */
export function getTopRule(
  metrics: NLPMetrics,
  context?: any
): AdaptiveRule | null {
  const triggered = evaluateRules(metrics, context);
  return triggered.length > 0 ? triggered[0] : null;
}

/**
 * Generate adaptive learning items based on metrics
 */
export function generateAdaptiveItems(
  metrics: NLPMetrics,
  repeatedWords?: string[]
): AdaptiveItem[] {
  const items: AdaptiveItem[] = [];

  // Synonym nudge for repeated words
  if (repeatedWords && repeatedWords.length > 0) {
    items.push({
      id: 'synonym_nudge_repeated',
      type: 'synonym_nudge',
      content: {
        title: 'Vocabulary Variety',
        targetWords: repeatedWords,
        message: `You used these words multiple times: ${repeatedWords.join(', ')}. Try using synonyms!`,
        suggestions: getSynonymSuggestions(repeatedWords)
      },
      reason: 'Word repetition detected'
    });
  }

  // Low TTR nudge
  if (metrics.ttr < 0.35) {
    items.push({
      id: 'vocabulary_expansion',
      type: 'vocabulary_expansion',
      content: {
        title: 'Expand Your Vocabulary',
        message: 'Your vocabulary diversity is low. Try using more varied words.',
        exercises: getVocabularyExercises(metrics)
      },
      reason: 'Low type-token ratio'
    });
  }

  // Fluency practice for high pauses
  if ((metrics.pause_ratio || 0) > 0.5) {
    items.push({
      id: 'fluency_practice',
      type: 'fluency_practice',
      content: {
        title: 'Fluency Booster',
        message: 'Practice speaking more continuously with fewer pauses.',
        exercises: getFluencyExercises()
      },
      reason: 'High pause ratio'
    });
  }

  return items;
}

/**
 * Get synonym suggestions for repeated words
 */
function getSynonymSuggestions(words: string[]): Record<string, string[]> {
  const suggestions: Record<string, string[]> = {};

  // Basic synonym mapping (in production, use a proper thesaurus API)
  const synonymMap: Record<string, string[]> = {
    'good': ['excellent', 'great', 'wonderful', 'fantastic', 'superb', 'fine'],
    'bad': ['poor', 'terrible', 'awful', 'unpleasant', 'negative'],
    'very': ['extremely', 'highly', 'remarkably', 'exceptionally'],
    'nice': ['pleasant', 'lovely', 'delightful', 'agreeable'],
    'said': ['stated', 'mentioned', 'expressed', 'remarked', 'noted'],
    'think': ['believe', 'consider', 'suppose', 'imagine', 'assume'],
    'like': ['enjoy', 'appreciate', 'favor', 'prefer'],
    'get': ['obtain', 'receive', 'acquire', 'gain', 'achieve']
  };

  words.forEach(word => {
    const lower = word.toLowerCase();
    if (synonymMap[lower]) {
      suggestions[word] = synonymMap[lower];
    }
  });

  return suggestions;
}

/**
 * Generate vocabulary exercises based on metrics
 */
function getVocabularyExercises(metrics: NLPMetrics): any[] {
  return [
    {
      type: 'synonym_replacement',
      instruction: 'Replace common words with more specific alternatives'
    },
    {
      type: 'description_challenge',
      instruction: 'Describe the same thing in three different ways'
    },
    {
      type: 'word_association',
      instruction: 'Create word chains with related vocabulary'
    }
  ];
}

/**
 * Generate fluency exercises
 */
function getFluencyExercises(): any[] {
  return [
    {
      type: 'continuous_counting',
      instruction: 'Count from 1-20 without pausing'
    },
    {
      type: 'story_chain',
      instruction: 'Tell a story adding one sentence at a time without stopping'
    },
    {
      type: 'rapid_description',
      instruction: 'Describe your day in 30 seconds without pausing'
    }
  ];
}