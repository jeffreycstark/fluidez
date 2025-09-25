import { useState } from 'react';
import { logEvent } from '../lib/supabase';

interface SynonymNudgeProps {
  targetWord: string;
  suggestions: string[];
  message?: string;
  attemptId: string;
  onComplete: () => void;
  onSkip: () => void;
}

export function SynonymNudge({
  targetWord,
  suggestions,
  message,
  attemptId,
  onComplete,
  onSkip
}: SynonymNudgeProps) {
  const [selectedSynonyms, setSelectedSynonyms] = useState<string[]>([]);
  const [userSentence, setUserSentence] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);

  const handleSynonymClick = (synonym: string) => {
    if (selectedSynonyms.includes(synonym)) {
      setSelectedSynonyms(selectedSynonyms.filter(s => s !== synonym));
    } else {
      setSelectedSynonyms([...selectedSynonyms, synonym]);
    }
  };

  const handleSubmit = async () => {
    // Log the interaction
    await logEvent({
      attempt_id: attemptId,
      t: Date.now() / 1000,
      type: 'synonym_nudge_completed',
      payload: {
        target_word: targetWord,
        selected_synonyms: selectedSynonyms,
        user_sentence: userSentence,
        all_suggestions: suggestions
      }
    });

    setShowFeedback(true);
    setTimeout(() => {
      onComplete();
    }, 2000);
  };

  return (
    <div style={{
      maxWidth: '600px',
      margin: '2rem auto',
      padding: '2rem',
      backgroundColor: '#FFF9C4',
      borderRadius: '12px',
      border: '2px solid #F9A825'
    }}>
      <div style={{
        fontSize: '2rem',
        marginBottom: '1rem',
        textAlign: 'center'
      }}>
        💡 Vocabulary Boost!
      </div>

      <h2 style={{ marginBottom: '1rem', textAlign: 'center' }}>
        Synonym Alert: "{targetWord}"
      </h2>

      {message && (
        <p style={{
          marginBottom: '1.5rem',
          textAlign: 'center',
          fontSize: '1.1rem'
        }}>
          {message}
        </p>
      )}

      <div style={{
        backgroundColor: 'white',
        padding: '1rem',
        borderRadius: '8px',
        marginBottom: '1.5rem'
      }}>
        <p style={{ marginBottom: '1rem', fontWeight: 'bold' }}>
          Instead of "{targetWord}", try these alternatives:
        </p>

        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5rem'
        }}>
          {suggestions.map(synonym => (
            <button
              key={synonym}
              onClick={() => handleSynonymClick(synonym)}
              style={{
                padding: '0.5rem 1rem',
                fontSize: '1rem',
                backgroundColor: selectedSynonyms.includes(synonym) ? '#4CAF50' : '#f0f0f0',
                color: selectedSynonyms.includes(synonym) ? 'white' : '#333',
                border: '2px solid',
                borderColor: selectedSynonyms.includes(synonym) ? '#4CAF50' : '#ddd',
                borderRadius: '20px',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {synonym}
            </button>
          ))}
        </div>
      </div>

      <div style={{
        backgroundColor: 'white',
        padding: '1rem',
        borderRadius: '8px',
        marginBottom: '1.5rem'
      }}>
        <p style={{ marginBottom: '0.5rem', fontWeight: 'bold' }}>
          Practice: Use one of these synonyms in a sentence
        </p>
        <textarea
          value={userSentence}
          onChange={(e) => setUserSentence(e.target.value)}
          placeholder={`Example: "That was an excellent presentation!" (using "excellent" instead of "${targetWord}")`}
          style={{
            width: '100%',
            minHeight: '80px',
            padding: '0.5rem',
            fontSize: '1rem',
            border: '1px solid #ddd',
            borderRadius: '4px',
            resize: 'vertical'
          }}
        />
      </div>

      {showFeedback && (
        <div style={{
          padding: '1rem',
          backgroundColor: '#E8F5E9',
          borderRadius: '8px',
          marginBottom: '1rem',
          textAlign: 'center'
        }}>
          <strong>✅ Great job exploring new vocabulary!</strong>
        </div>
      )}

      <div style={{
        display: 'flex',
        gap: '1rem',
        justifyContent: 'center'
      }}>
        <button
          onClick={handleSubmit}
          disabled={selectedSynonyms.length === 0 && !userSentence}
          style={{
            padding: '0.75rem 2rem',
            fontSize: '1.1rem',
            backgroundColor: selectedSynonyms.length > 0 || userSentence ? '#4CAF50' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: selectedSynonyms.length > 0 || userSentence ? 'pointer' : 'not-allowed'
          }}
        >
          Continue
        </button>

        <button
          onClick={onSkip}
          style={{
            padding: '0.75rem 1.5rem',
            fontSize: '1.1rem',
            backgroundColor: '#6c757d',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer'
          }}
        >
          Skip
        </button>
      </div>

      <div style={{
        marginTop: '1.5rem',
        padding: '1rem',
        backgroundColor: '#FFF3E0',
        borderRadius: '8px',
        fontSize: '0.9rem',
        textAlign: 'center'
      }}>
        <strong>💡 Tip:</strong> Using varied vocabulary makes your speech more engaging and shows language mastery!
      </div>
    </div>
  );
}