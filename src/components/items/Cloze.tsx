import { useState } from 'react';

export interface ClozeBlank {
  id: string;
  answer: string;
  alternatives?: string[];
  hint?: string;
}

export interface ClozeProps {
  id: string;
  text: string;
  blanks: ClozeBlank[];
  onSubmit: (answers: Record<string, string>, score: number) => void;
  disabled?: boolean;
}

export function Cloze({ id, text, blanks, onSubmit, disabled }: ClozeProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [results, setResults] = useState<Record<string, boolean>>({});

  const handleInputChange = (blankId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [blankId]: value }));
  };

  const handleSubmit = () => {
    const newResults: Record<string, boolean> = {};
    let correctCount = 0;

    blanks.forEach(blank => {
      const userAnswer = answers[blank.id]?.toLowerCase().trim() || '';
      const isCorrect =
        userAnswer === blank.answer.toLowerCase() ||
        (blank.alternatives?.some(alt => alt.toLowerCase() === userAnswer) || false);

      newResults[blank.id] = isCorrect;
      if (isCorrect) correctCount++;
    });

    setResults(newResults);
    setSubmitted(true);

    const score = Math.round((correctCount / blanks.length) * 100);
    onSubmit(answers, score);
  };

  const renderTextWithBlanks = () => {
    let processedText = text;
    const elements: JSX.Element[] = [];
    let lastIndex = 0;

    // Sort blanks by their position in text to process in order
    const blankPositions = blanks.map(blank => {
      const pattern = `{{${blank.answer}}}`;
      const index = text.indexOf(pattern);
      return { blank, pattern, index };
    }).sort((a, b) => a.index - b.index);

    blankPositions.forEach(({ blank, pattern }) => {
      const index = processedText.indexOf(pattern);

      if (index !== -1) {
        // Add text before the blank
        if (index > 0) {
          elements.push(
            <span key={`text-${lastIndex}`}>
              {processedText.substring(0, index)}
            </span>
          );
        }

        // Add the input field
        elements.push(
          <span key={`blank-${blank.id}`} style={{ display: 'inline-block', margin: '0 4px' }}>
            <input
              type="text"
              value={answers[blank.id] || ''}
              onChange={(e) => handleInputChange(blank.id, e.target.value)}
              disabled={disabled || submitted}
              placeholder={showHints && blank.hint ? blank.hint : '?'}
              style={{
                width: `${Math.max(blank.answer.length * 10, 80)}px`,
                padding: '4px 8px',
                fontSize: 'inherit',
                border: submitted
                  ? results[blank.id]
                    ? '2px solid #4CAF50'
                    : '2px solid #f44336'
                  : '2px solid #2196F3',
                borderRadius: '4px',
                backgroundColor: submitted
                  ? results[blank.id]
                    ? '#E8F5E9'
                    : '#FFEBEE'
                  : 'white'
              }}
            />
            {submitted && (
              <span style={{
                marginLeft: '4px',
                color: results[blank.id] ? '#4CAF50' : '#f44336',
                fontWeight: 'bold'
              }}>
                {results[blank.id] ? '✓' : `✗ (${blank.answer})`}
              </span>
            )}
          </span>
        );

        processedText = processedText.substring(index + pattern.length);
        lastIndex = index + pattern.length;
      }
    });

    // Add any remaining text
    if (processedText.length > 0) {
      elements.push(
        <span key={`text-final`}>{processedText}</span>
      );
    }

    return elements;
  };

  const allAnswered = blanks.every(blank => answers[blank.id]?.trim());
  const score = submitted
    ? Math.round((Object.values(results).filter(r => r).length / blanks.length) * 100)
    : 0;

  return (
    <div style={{
      padding: '1.5rem',
      backgroundColor: '#f8f9fa',
      borderRadius: '12px',
      marginBottom: '1rem'
    }}>
      <div style={{
        fontSize: '1.1rem',
        lineHeight: '2',
        marginBottom: '1.5rem',
        padding: '1rem',
        backgroundColor: 'white',
        borderRadius: '8px'
      }}>
        {renderTextWithBlanks()}
      </div>

      {!submitted && !showHints && (
        <button
          onClick={() => setShowHints(true)}
          style={{
            padding: '0.5rem 1rem',
            fontSize: '0.9rem',
            backgroundColor: '#FF9800',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            marginRight: '1rem'
          }}
        >
          Show Hints
        </button>
      )}

      {!submitted && (
        <button
          onClick={handleSubmit}
          disabled={!allAnswered || disabled}
          style={{
            padding: '0.75rem 2rem',
            fontSize: '1rem',
            backgroundColor: allAnswered ? '#2196F3' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: allAnswered ? 'pointer' : 'not-allowed',
            opacity: allAnswered ? 1 : 0.6
          }}
        >
          Submit Answers
        </button>
      )}

      {submitted && (
        <div style={{
          marginTop: '1rem',
          padding: '1rem',
          backgroundColor: score >= 70 ? '#E8F5E9' : '#FFEBEE',
          borderRadius: '8px',
          borderLeft: `4px solid ${score >= 70 ? '#4CAF50' : '#f44336'}`
        }}>
          <strong>Score: {score}%</strong>
          <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
            You got {Object.values(results).filter(r => r).length} out of {blanks.length} correct.
          </p>
        </div>
      )}
    </div>
  );
}