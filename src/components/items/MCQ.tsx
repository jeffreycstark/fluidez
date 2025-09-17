import { useState } from 'react';

export interface MCQOption {
  id: string;
  text: string;
  correct?: boolean;
}

export interface MCQProps {
  id: string;
  question: string;
  passage?: string;
  options: MCQOption[];
  explanation?: string;
  onSubmit: (answer: string, isCorrect: boolean) => void;
  disabled?: boolean;
}

export function MCQ({ id, question, passage, options, explanation, onSubmit, disabled }: MCQProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const handleSubmit = () => {
    if (!selectedOption) return;

    const isCorrect = options.find(opt => opt.id === selectedOption)?.correct || false;
    setSubmitted(true);
    setShowExplanation(true);
    onSubmit(selectedOption, isCorrect);
  };

  const getOptionStyle = (optionId: string): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      padding: '0.75rem',
      margin: '0.5rem 0',
      border: '2px solid #e0e0e0',
      borderRadius: '8px',
      cursor: disabled || submitted ? 'default' : 'pointer',
      transition: 'all 0.2s',
      backgroundColor: 'white'
    };

    if (!submitted) {
      if (selectedOption === optionId) {
        baseStyle.borderColor = '#2196F3';
        baseStyle.backgroundColor = '#E3F2FD';
      }
      return baseStyle;
    }

    const option = options.find(opt => opt.id === optionId);
    if (option?.correct) {
      baseStyle.borderColor = '#4CAF50';
      baseStyle.backgroundColor = '#E8F5E9';
    } else if (selectedOption === optionId) {
      baseStyle.borderColor = '#f44336';
      baseStyle.backgroundColor = '#FFEBEE';
    }

    return baseStyle;
  };

  return (
    <div style={{
      padding: '1.5rem',
      backgroundColor: '#f8f9fa',
      borderRadius: '12px',
      marginBottom: '1rem'
    }}>
      {passage && (
        <div style={{
          padding: '1rem',
          backgroundColor: 'white',
          borderRadius: '8px',
          marginBottom: '1rem',
          fontStyle: 'italic',
          lineHeight: '1.6'
        }}>
          {passage}
        </div>
      )}

      <h3 style={{ marginBottom: '1rem', color: '#333' }}>{question}</h3>

      <div style={{ marginBottom: '1rem' }}>
        {options.map((option) => (
          <div
            key={option.id}
            style={getOptionStyle(option.id)}
            onClick={() => !submitted && !disabled && setSelectedOption(option.id)}
          >
            <label style={{
              display: 'flex',
              alignItems: 'center',
              cursor: disabled || submitted ? 'default' : 'pointer'
            }}>
              <input
                type="radio"
                name={`mcq-${id}`}
                value={option.id}
                checked={selectedOption === option.id}
                onChange={() => setSelectedOption(option.id)}
                disabled={disabled || submitted}
                style={{ marginRight: '0.75rem' }}
              />
              <span style={{ flex: 1 }}>{option.text}</span>
              {submitted && option.correct && (
                <span style={{ color: '#4CAF50', marginLeft: '0.5rem' }}>✓</span>
              )}
              {submitted && selectedOption === option.id && !option.correct && (
                <span style={{ color: '#f44336', marginLeft: '0.5rem' }}>✗</span>
              )}
            </label>
          </div>
        ))}
      </div>

      {!submitted && (
        <button
          onClick={handleSubmit}
          disabled={!selectedOption || disabled}
          style={{
            padding: '0.75rem 2rem',
            fontSize: '1rem',
            backgroundColor: selectedOption ? '#2196F3' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: selectedOption ? 'pointer' : 'not-allowed',
            opacity: selectedOption ? 1 : 0.6
          }}
        >
          Submit Answer
        </button>
      )}

      {submitted && (
        <div style={{
          marginTop: '1rem',
          padding: '1rem',
          backgroundColor: options.find(opt => opt.id === selectedOption)?.correct
            ? '#E8F5E9'
            : '#FFEBEE',
          borderRadius: '8px',
          borderLeft: `4px solid ${
            options.find(opt => opt.id === selectedOption)?.correct
              ? '#4CAF50'
              : '#f44336'
          }`
        }}>
          <strong>
            {options.find(opt => opt.id === selectedOption)?.correct
              ? '✓ Correct!'
              : '✗ Incorrect'}
          </strong>
          {explanation && showExplanation && (
            <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              {explanation}
            </p>
          )}
        </div>
      )}
    </div>
  );
}