import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, saveAttempt, logEvent } from '../lib/supabase';

interface VocabularyItem {
  id: string;
  word: string;
  definition: string;
  exampleSentence?: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export function VocabularyPractice() {
  const navigate = useNavigate();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [vocabularyItems, setVocabularyItems] = useState<VocabularyItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [showDefinition, setShowDefinition] = useState(false);
  const [score, setScore] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initializeSession();
  }, []);

  async function initializeSession() {
    try {
      // Create attempt
      const attempt = await saveAttempt({
        learner_id: crypto.randomUUID(),
        meta: { assessment_type: 'vocabulary_practice' }
      });
      setAttemptId(attempt.id);

      // Log session start
      await logEvent({
        attempt_id: attempt.id,
        t: new Date().toISOString(),
        type: 'session_start',
        payload: { component: 'VocabularyPractice' }
      });

      // Load vocabulary items
      loadVocabularyItems();
    } catch (error) {
      console.error('Failed to initialize session:', error);
    }
  }

  async function loadVocabularyItems() {
    setIsLoading(true);
    try {
      // Mock vocabulary items for now
      const mockItems: VocabularyItem[] = [
        {
          id: '1',
          word: 'resilient',
          definition: 'able to recover quickly from difficult conditions',
          exampleSentence: 'The community proved to be resilient after the storm.',
          difficulty: 'intermediate'
        },
        {
          id: '2',
          word: 'eloquent',
          definition: 'fluent or persuasive in speaking or writing',
          exampleSentence: 'She gave an eloquent speech at the ceremony.',
          difficulty: 'intermediate'
        },
        {
          id: '3',
          word: 'meticulous',
          definition: 'showing great attention to detail; very careful and precise',
          exampleSentence: 'The artist was meticulous in her work.',
          difficulty: 'advanced'
        },
        {
          id: '4',
          word: 'ambiguous',
          definition: 'open to more than one interpretation; not having one obvious meaning',
          exampleSentence: 'The instructions were ambiguous and confusing.',
          difficulty: 'intermediate'
        },
        {
          id: '5',
          word: 'pragmatic',
          definition: 'dealing with things sensibly and realistically',
          exampleSentence: 'We need a pragmatic approach to solve this problem.',
          difficulty: 'advanced'
        }
      ];

      setVocabularyItems(mockItems);
      setIsLoading(false);
    } catch (error) {
      console.error('Failed to load vocabulary items:', error);
      setIsLoading(false);
    }
  }

  function handleNext() {
    if (currentIndex < vocabularyItems.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setUserAnswer('');
      setShowDefinition(false);
    } else {
      // Complete practice
      completePractice();
    }
  }

  function handleCheckAnswer() {
    setShowDefinition(true);

    // Simple scoring: award point if answer contains key parts of definition
    const currentItem = vocabularyItems[currentIndex];
    const answerLower = userAnswer.toLowerCase();
    const definitionWords = currentItem.definition.toLowerCase().split(' ');

    const matchingWords = definitionWords.filter(word =>
      word.length > 3 && answerLower.includes(word)
    );

    if (matchingWords.length >= 2) {
      setScore(score + 1);
      logEvent({
        attempt_id: attemptId!,
        t: new Date().toISOString(),
        type: 'vocabulary_correct',
        payload: { word: currentItem.word, score: score + 1 }
      });
    }
  }

  async function completePractice() {
    if (!attemptId) return;

    await logEvent({
      attempt_id: attemptId,
      t: new Date().toISOString(),
      type: 'practice_complete',
      payload: {
        final_score: score,
        total_items: vocabularyItems.length,
        percentage: Math.round((score / vocabularyItems.length) * 100)
      }
    });

    navigate('/results', {
      state: {
        attemptId,
        assessmentType: 'vocabulary',
        score,
        totalItems: vocabularyItems.length
      }
    });
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-xl text-gray-600">Loading vocabulary items...</div>
      </div>
    );
  }

  const currentItem = vocabularyItems[currentIndex];
  const progress = ((currentIndex + 1) / vocabularyItems.length) * 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Vocabulary Practice</h1>
          <div className="flex justify-between items-center">
            <span className="text-gray-600">
              Word {currentIndex + 1} of {vocabularyItems.length}
            </span>
            <span className="text-gray-600">
              Score: {score}/{vocabularyItems.length}
            </span>
          </div>

          {/* Progress bar */}
          <div className="mt-4 bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Vocabulary Card */}
        <div className="bg-white rounded-xl shadow-lg p-8">
          <div className="mb-6">
            <h2 className="text-4xl font-bold text-blue-600 mb-2">
              {currentItem.word}
            </h2>
            <span className="inline-block px-3 py-1 bg-gray-100 rounded-full text-sm text-gray-600">
              {currentItem.difficulty}
            </span>
          </div>

          {currentItem.exampleSentence && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg">
              <p className="text-gray-700 italic">"{currentItem.exampleSentence}"</p>
            </div>
          )}

          <div className="mb-6">
            <label className="block text-gray-700 font-medium mb-2">
              What does this word mean?
            </label>
            <textarea
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              className="w-full p-4 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:outline-none resize-none"
              rows={3}
              placeholder="Type your definition here..."
              disabled={showDefinition}
            />
          </div>

          {showDefinition && (
            <div className="mb-6 p-4 bg-green-50 border-2 border-green-200 rounded-lg">
              <p className="font-medium text-gray-700 mb-1">Definition:</p>
              <p className="text-gray-800">{currentItem.definition}</p>
            </div>
          )}

          <div className="flex gap-4">
            {!showDefinition ? (
              <button
                onClick={handleCheckAnswer}
                disabled={!userAnswer.trim()}
                className="flex-1 py-3 px-6 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Check Answer
              </button>
            ) : (
              <button
                onClick={handleNext}
                className="flex-1 py-3 px-6 bg-green-500 text-white rounded-lg hover:bg-green-600 transition"
              >
                {currentIndex < vocabularyItems.length - 1 ? 'Next Word' : 'Complete Practice'}
              </button>
            )}
          </div>
        </div>

        {/* Hint */}
        <div className="mt-6 text-center text-gray-600 text-sm">
          Try to define the word in your own words before checking the answer
        </div>
      </div>
    </div>
  );
}