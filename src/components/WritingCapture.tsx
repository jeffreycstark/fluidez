import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, saveAttempt, logEvent, createProcessingJob } from '../lib/supabase';

interface WritingPrompt {
  id: string;
  title: string;
  prompt: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  timeLimit: number; // in minutes
}

export function WritingCapture() {
  const navigate = useNavigate();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<WritingPrompt | null>(null);
  const [writingText, setWritingText] = useState('');
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    initializeSession();
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    // Update word count
    const words = writingText.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  }, [writingText]);

  useEffect(() => {
    if (isTimerActive && timeRemaining > 0) {
      intervalRef.current = window.setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            setIsTimerActive(false);
            handleTimeUp();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isTimerActive, timeRemaining]);

  async function initializeSession() {
    try {
      // Create attempt
      const attempt = await saveAttempt({
        learner_id: crypto.randomUUID(),
        meta: { assessment_type: 'writing_capture' }
      });
      setAttemptId(attempt.id);

      // Log session start
      await logEvent({
        attempt_id: attempt.id,
        t: new Date().toISOString(),
        type: 'session_start',
        payload: { component: 'WritingCapture' }
      });

      // Load writing prompt
      loadWritingPrompt();
    } catch (error) {
      console.error('Failed to initialize session:', error);
    }
  }

  function loadWritingPrompt() {
    // Mock writing prompts
    const prompts: WritingPrompt[] = [
      {
        id: '1',
        title: 'Technology in Education',
        prompt: 'Discuss the advantages and disadvantages of using technology in the classroom. How has technology changed the way we learn?',
        difficulty: 'intermediate',
        timeLimit: 10
      },
      {
        id: '2',
        title: 'Environmental Protection',
        prompt: 'What are the most effective ways individuals can contribute to environmental protection? Provide specific examples.',
        difficulty: 'intermediate',
        timeLimit: 10
      },
      {
        id: '3',
        title: 'Work-Life Balance',
        prompt: 'In today\'s fast-paced world, how can people achieve a healthy work-life balance? What strategies would you recommend?',
        difficulty: 'advanced',
        timeLimit: 15
      }
    ];

    // Select random prompt
    const prompt = prompts[Math.floor(Math.random() * prompts.length)];
    setCurrentPrompt(prompt);
    setTimeRemaining(prompt.timeLimit * 60); // Convert to seconds
  }

  function startWriting() {
    setIsTimerActive(true);
    if (attemptId && currentPrompt) {
      logEvent({
        attempt_id: attemptId,
        t: new Date().toISOString(),
        type: 'writing_started',
        payload: { prompt_id: currentPrompt.id }
      });
    }
  }

  async function handleTimeUp() {
    if (attemptId) {
      await logEvent({
        attempt_id: attemptId,
        t: new Date().toISOString(),
        type: 'time_up',
        payload: { word_count: wordCount }
      });
    }
    // Auto-submit when time is up
    handleSubmit();
  }

  async function handleSubmit() {
    if (!attemptId || !currentPrompt || isSubmitting) return;

    setIsSubmitting(true);
    setIsTimerActive(false);

    try {
      // Calculate metrics
      const sentences = writingText.split(/[.!?]+/).filter(s => s.trim().length > 0);
      const averageWordsPerSentence = sentences.length > 0
        ? Math.round(wordCount / sentences.length)
        : 0;

      // Log completion event
      await logEvent({
        attempt_id: attemptId,
        t: new Date().toISOString(),
        type: 'writing_complete',
        payload: {
          prompt_id: currentPrompt.id,
          word_count: wordCount,
          sentence_count: sentences.length,
          average_words_per_sentence: averageWordsPerSentence,
          time_taken: (currentPrompt.timeLimit * 60) - timeRemaining,
          text_preview: writingText.substring(0, 200)
        }
      });

      // Save full text as artifact
      const blob = new Blob([writingText], { type: 'text/plain' });
      const fileName = `writing_${attemptId}_${Date.now()}.txt`;

      const { error: uploadError } = await supabase.storage
        .from('artifacts')
        .upload(fileName, blob);

      if (!uploadError) {
        await logEvent({
          attempt_id: attemptId,
          t: new Date().toISOString(),
          type: 'artifact_saved',
          payload: {
            kind: 'writing_text',
            storage_key: fileName
          }
        });
      }

      // Create processing job for advanced analysis (if needed)
      await createProcessingJob({
        path: fileName,
        meta: {
          attempt_id: attemptId,
          type: 'writing_analysis',
          prompt_id: currentPrompt.id
        }
      });

      // Navigate to results
      navigate('/results', {
        state: {
          attemptId,
          assessmentType: 'writing',
          wordCount,
          sentenceCount: sentences.length,
          timeTaken: (currentPrompt.timeLimit * 60) - timeRemaining
        }
      });
    } catch (error) {
      console.error('Failed to submit writing:', error);
      setIsSubmitting(false);
    }
  }

  function formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  if (!currentPrompt) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 flex items-center justify-center">
        <div className="text-xl text-gray-600">Loading writing prompt...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-4">Writing Assessment</h1>

          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1">
                <h2 className="text-xl font-semibold text-gray-800 mb-2">
                  {currentPrompt.title}
                </h2>
                <p className="text-gray-700">{currentPrompt.prompt}</p>
              </div>
              <span className="ml-4 px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                {currentPrompt.difficulty}
              </span>
            </div>

            {/* Stats Bar */}
            <div className="flex justify-between items-center pt-4 border-t">
              <div className="flex gap-6">
                <div>
                  <span className="text-sm text-gray-500">Time Remaining</span>
                  <p className={`text-2xl font-bold ${timeRemaining < 60 ? 'text-red-600' : 'text-gray-800'}`}>
                    {formatTime(timeRemaining)}
                  </p>
                </div>
                <div>
                  <span className="text-sm text-gray-500">Word Count</span>
                  <p className="text-2xl font-bold text-gray-800">{wordCount}</p>
                </div>
              </div>

              {!isTimerActive && timeRemaining > 0 && (
                <button
                  onClick={startWriting}
                  className="px-6 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition"
                >
                  Start Writing
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Writing Area */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <textarea
            value={writingText}
            onChange={(e) => setWritingText(e.target.value)}
            className="w-full h-96 p-4 border-2 border-gray-200 rounded-lg focus:border-purple-500 focus:outline-none resize-none font-serif text-lg"
            placeholder={isTimerActive ? "Start typing your response..." : "Click 'Start Writing' to begin"}
            disabled={!isTimerActive || timeRemaining === 0}
          />

          <div className="mt-6 flex justify-between items-center">
            <div className="text-sm text-gray-500">
              {wordCount === 0 ? (
                'Start typing to see word count'
              ) : (
                `${wordCount} words • Approximately ${Math.ceil(wordCount / 250)} minute${Math.ceil(wordCount / 250) !== 1 ? 's' : ''} to read`
              )}
            </div>

            <button
              onClick={handleSubmit}
              disabled={!isTimerActive || wordCount < 50 || isSubmitting}
              className="px-8 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Writing'}
            </button>
          </div>
        </div>

        {/* Tips */}
        <div className="mt-6 bg-blue-50 rounded-lg p-4">
          <h3 className="font-semibold text-blue-800 mb-2">Writing Tips:</h3>
          <ul className="text-sm text-blue-700 space-y-1">
            <li>• Structure your response with clear introduction, body, and conclusion</li>
            <li>• Use specific examples to support your points</li>
            <li>• Aim for at least 250-300 words for a complete response</li>
            <li>• Review your writing before submitting if time permits</li>
          </ul>
        </div>
      </div>
    </div>
  );
}