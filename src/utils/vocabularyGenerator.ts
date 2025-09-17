import wordlistData from '../cefr/wordlist.json';

export interface VocabularyWord {
  lemma: string;
  band: string;
  pos: string;
  definition: string;
  example: string;
  distractors: string[];
}

export interface GeneratedMCQ {
  id: string;
  type: 'mcq';
  question: string;
  options: Array<{ id: string; text: string; correct: boolean }>;
  explanation: string;
  band: string;
  word: VocabularyWord;
}

export interface GeneratedCloze {
  id: string;
  type: 'cloze';
  text: string;
  blanks: Array<{
    id: string;
    answer: string;
    alternatives?: string[];
    hint?: string;
  }>;
  band: string;
  words: VocabularyWord[];
}

export type GeneratedItem = GeneratedMCQ | GeneratedCloze;

/**
 * Shuffles an array using Fisher-Yates algorithm
 */
function shuffle<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Gets words filtered by bands
 */
function getWordsByBands(bands: string[]): VocabularyWord[] {
  return wordlistData.words.filter(word => bands.includes(word.band));
}

/**
 * Generates an MCQ item from a word
 */
function generateMCQFromWord(word: VocabularyWord, index: number): GeneratedMCQ {
  // Create options: correct answer + distractors
  const options = [
    { id: 'correct', text: word.lemma, correct: true },
    ...word.distractors.slice(0, 3).map((distractor, i) => ({
      id: `distractor-${i}`,
      text: distractor,
      correct: false
    }))
  ];

  // Shuffle options and reassign IDs
  const shuffledOptions = shuffle(options).map((opt, i) => ({
    ...opt,
    id: String.fromCharCode(97 + i) // 'a', 'b', 'c', 'd'
  }));

  // Generate question based on word type
  const questionTypes = [
    {
      question: `Choose the word that means: "${word.definition}"`,
      explanation: `The correct answer is '${word.lemma}'. ${word.example}`
    },
    {
      question: `Which word completes this sentence? "${word.example.replace(word.lemma, '_____')}"`,
      explanation: `'${word.lemma}' is the correct word. It means: ${word.definition}`
    },
    {
      question: `Select the ${word.pos} that best fits: "${word.definition}"`,
      explanation: `'${word.lemma}' (${word.pos}) - Example: ${word.example}`
    }
  ];

  const selectedQuestion = questionTypes[index % questionTypes.length];

  return {
    id: `mcq-${word.band}-${index}`,
    type: 'mcq',
    question: selectedQuestion.question,
    options: shuffledOptions,
    explanation: selectedQuestion.explanation,
    band: word.band,
    word
  };
}

/**
 * Generates a Cloze item from multiple words
 */
function generateClozeFromWords(words: VocabularyWord[], index: number): GeneratedCloze {
  // Select 1-3 words for the cloze
  const numWords = Math.min(words.length, Math.floor(Math.random() * 2) + 2);
  const selectedWords = words.slice(0, numWords);

  // Create sentence templates
  const templates = [
    {
      getTemplate: (w: VocabularyWord[]) => {
        if (w.length === 2) {
          return `The {{${w[0].lemma}}} was very {{${w[1].lemma}}} today.`;
        }
        return `I need to {{${w[0].lemma}}} this important task.`;
      }
    },
    {
      getTemplate: (w: VocabularyWord[]) => {
        if (w.length >= 2) {
          return `We should {{${w[0].lemma}}} the {{${w[1].lemma}}} carefully.`;
        }
        return `This is a very {{${w[0].lemma}}} situation.`;
      }
    },
    {
      getTemplate: (w: VocabularyWord[]) => {
        if (w.length >= 3) {
          return `It's {{${w[0].lemma}}} to {{${w[1].lemma}}} when you're {{${w[2].lemma}}}.`;
        } else if (w.length === 2) {
          return `The {{${w[0].lemma}}} helped me {{${w[1].lemma}}} the problem.`;
        }
        return `Please {{${w[0].lemma}}} this message to everyone.`;
      }
    }
  ];

  const template = templates[index % templates.length];
  const text = template.getTemplate(selectedWords);

  const blanks = selectedWords.map((word, i) => ({
    id: `blank-${i}`,
    answer: word.lemma,
    alternatives: word.distractors.filter(d =>
      d.length === word.lemma.length ||
      Math.abs(d.length - word.lemma.length) <= 2
    ).slice(0, 1),
    hint: word.pos === 'verb' ? 'verb' :
          word.pos === 'adjective' ? 'describing word' :
          word.pos === 'noun' ? 'thing/person' :
          word.definition.split(' ').slice(0, 3).join(' ')
  }));

  return {
    id: `cloze-${index}`,
    type: 'cloze',
    text,
    blanks,
    band: selectedWords[0].band,
    words: selectedWords
  };
}

/**
 * Generates a mixed set of vocabulary exercises
 * @param numMCQ Number of MCQ items to generate (default 8)
 * @param numCloze Number of Cloze items to generate (default 4)
 * @param bands CEFR bands to include (default A1-B2)
 * @returns Array of generated items
 */
export function generateVocabularyExercises(
  numMCQ: number = 8,
  numCloze: number = 4,
  bands: string[] = ['A1', 'A2', 'B1', 'B2']
): GeneratedItem[] {
  const words = getWordsByBands(bands);
  const shuffledWords = shuffle(words);

  const items: GeneratedItem[] = [];

  // Generate MCQs
  for (let i = 0; i < Math.min(numMCQ, shuffledWords.length); i++) {
    items.push(generateMCQFromWord(shuffledWords[i], i));
  }

  // Generate Clozes (using remaining words)
  const remainingWords = shuffledWords.slice(numMCQ);
  for (let i = 0; i < numCloze && remainingWords.length > 0; i++) {
    const wordsForCloze = remainingWords.slice(i * 2, (i + 1) * 2 + 1);
    if (wordsForCloze.length > 0) {
      items.push(generateClozeFromWords(wordsForCloze, i));
    }
  }

  // Shuffle all items for mixed presentation
  return shuffle(items);
}

/**
 * Calculates the score for a set of items
 * @param items The items that were presented
 * @param responses User responses keyed by item ID
 * @returns Score object with details
 */
export function calculateScore(
  items: GeneratedItem[],
  responses: Map<string, { answer: any; isCorrect: boolean; time?: number }>
): {
  totalScore: number;
  maxScore: number;
  percentage: number;
  byBand: Record<string, { correct: number; total: number }>;
  byType: Record<string, { correct: number; total: number }>;
} {
  let totalScore = 0;
  const maxScore = items.length;
  const byBand: Record<string, { correct: number; total: number }> = {};
  const byType: Record<string, { correct: number; total: number }> = {};

  items.forEach(item => {
    const response = responses.get(item.id);
    const isCorrect = response?.isCorrect || false;

    if (isCorrect) totalScore++;

    // Track by band
    if (!byBand[item.band]) {
      byBand[item.band] = { correct: 0, total: 0 };
    }
    byBand[item.band].total++;
    if (isCorrect) byBand[item.band].correct++;

    // Track by type
    if (!byType[item.type]) {
      byType[item.type] = { correct: 0, total: 0 };
    }
    byType[item.type].total++;
    if (isCorrect) byType[item.type].correct++;
  });

  return {
    totalScore,
    maxScore,
    percentage: Math.round((totalScore / maxScore) * 100),
    byBand,
    byType
  };
}