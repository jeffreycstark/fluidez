/**
 * Placement Test Component
 *
 * Comprehensive CEFR placement test using adaptive assessment
 * Replaces the placeholder component with full implementation
 */

import { useEffect, useState } from 'react';
import { useMachine } from '@xstate/react';
import { useNavigate } from 'react-router-dom';
import { placementTestMachine, PlacementTestItem } from '../machines/placementTestMachine';
import { CEFRLevel } from '../lib/cefrEngine';

export function PlacementTest() {
  const navigate = useNavigate();
  const [state, send] = useMachine(placementTestMachine);
  const [learnerId] = useState(() => `user-${Date.now()}`); // In real app, get from auth
  const [clozeInput, setClozeInput] = useState(''); // For cloze test inputs

  // Initialize test when component mounts
  useEffect(() => {
    if (state.matches('idle')) {
      send({ type: 'START_TEST', learner_id: learnerId });
    }
  }, [state, send, learnerId]);

  const handleAnswerSubmit = (answer: string, confidence: number = 0.7) => {
    send({ type: 'SUBMIT_ANSWER', answer, confidence });
  };

  const handleSkip = () => {
    send({ type: 'SKIP_ITEM' });
  };

  const handleRestart = () => {
    send({ type: 'RESTART_TEST' });
  };

  const renderPhaseProgress = () => {
    const { current_phase, current_item_index } = state.context;
    const phases = {
      screener: { name: 'Quick Assessment', total: 8 },
      skill_assessment: { name: 'Skill Evaluation', total: 15 },
      confirmation: { name: 'Level Confirmation', total: 5 }
    };

    const currentPhase = phases[current_phase];
    const progress = Math.min(100, (current_item_index / currentPhase.total) * 100);

    return (
      <div style={progressContainerStyle}>
        <div style={phaseInfoStyle}>
          <h3>{currentPhase.name}</h3>
          <span>{current_item_index} / {currentPhase.total} questions</span>
        </div>
        <div style={progressBarStyle}>
          <div style={{ ...progressFillStyle, width: `${progress}%` }} />
        </div>
      </div>
    );
  };

  const renderMultipleChoiceItem = (item: PlacementTestItem) => {
    return (
      <div style={itemContainerStyle}>
        <div style={questionStyle}>
          <h2>Question {state.context.current_item_index + 1}</h2>
          <p style={promptStyle}>{item.prompt}</p>
        </div>

        {item.options && (
          <div style={optionsContainerStyle}>
            {Object.entries(item.options).map(([key, value]) => (
              <button
                key={key}
                onClick={() => handleAnswerSubmit(key)}
                style={optionButtonStyle}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f0f8ff';
                  e.currentTarget.style.borderColor = '#4CAF50';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'white';
                  e.currentTarget.style.borderColor = '#ddd';
                }}
              >
                <span style={optionKeyStyle}>{key.toUpperCase()}</span>
                <span style={optionValueStyle}>{value}</span>
              </button>
            ))}
          </div>
        )}

        <div style={actionButtonsStyle}>
          <button
            onClick={handleSkip}
            style={secondaryButtonStyle}
          >
            Skip Question
          </button>
        </div>
      </div>
    );
  };

  const renderClozeItem = (item: PlacementTestItem) => {

    return (
      <div style={itemContainerStyle}>
        <div style={questionStyle}>
          <h2>Complete the Sentence</h2>
          <p style={promptStyle}>
            {item.prompt.split('_____').map((part, index) => (
              <span key={index}>
                {part}
                {index < item.prompt.split('_____').length - 1 && (
                  <input
                    type="text"
                    value={clozeInput}
                    onChange={(e) => setClozeInput(e.target.value)}
                    style={textInputStyle}
                    placeholder="..."
                    autoFocus={index === 0}
                  />
                )}
              </span>
            ))}
          </p>
        </div>

        <div style={actionButtonsStyle}>
          <button
            onClick={() => handleAnswerSubmit(clozeInput.trim())}
            disabled={!clozeInput.trim()}
            style={clozeInput.trim() ? primaryButtonStyle : disabledButtonStyle}
          >
            Submit Answer
          </button>
          <button
            onClick={handleSkip}
            style={secondaryButtonStyle}
          >
            Skip Question
          </button>
        </div>
      </div>
    );
  };

  const renderCurrentItem = () => {
    const { current_item } = state.context;

    if (!current_item) {
      return <div style={loadingStyle}>Loading next question...</div>;
    }

    switch (current_item.type) {
      case 'multiple_choice':
        return renderMultipleChoiceItem(current_item);
      case 'cloze':
        return renderClozeItem(current_item);
      default:
        return (
          <div style={itemContainerStyle}>
            <p>Question type {current_item.type} not yet implemented</p>
            <button onClick={handleSkip} style={secondaryButtonStyle}>
              Skip Question
            </button>
          </div>
        );
    }
  };

  const renderResults = () => {
    const {
      final_level,
      final_confidence,
      skill_breakdown,
      adaptive_state,
      responses
    } = state.context;

    const completionTime = Math.round((Date.now() - state.context.start_time) / (1000 * 60));
    const accuracy = responses.length > 0 ?
      Math.round((responses.filter(r => r.is_correct).length / responses.length) * 100) :
      0;

    return (
      <div style={resultsContainerStyle}>
        <div style={resultsHeaderStyle}>
          <h1>🎉 Placement Test Complete!</h1>
          <div style={levelBadgeStyle}>
            <span style={levelLabelStyle}>Your CEFR Level</span>
            <span style={levelValueStyle}>{final_level}</span>
            <span style={confidenceStyle}>
              {Math.round((final_confidence || 0) * 100)}% confidence
            </span>
          </div>
        </div>

        <div style={statsGridStyle}>
          <div style={statCardStyle}>
            <h3>Time Taken</h3>
            <div style={statValueStyle}>{completionTime} minutes</div>
          </div>
          <div style={statCardStyle}>
            <h3>Questions Answered</h3>
            <div style={statValueStyle}>{responses.length}</div>
          </div>
          <div style={statCardStyle}>
            <h3>Accuracy</h3>
            <div style={statValueStyle}>{accuracy}%</div>
          </div>
        </div>

        {skill_breakdown && (
          <div style={skillBreakdownStyle}>
            <h3>Skill Breakdown</h3>
            <div style={skillGridStyle}>
              {Object.entries(skill_breakdown).map(([skill, data]) => (
                <div key={skill} style={skillCardStyle}>
                  <h4>{skill.charAt(0).toUpperCase() + skill.slice(1)}</h4>
                  <div style={skillLevelStyle}>{data.level}</div>
                  <div style={skillContributionStyle}>
                    Contribution: {Math.round(data.contribution * 100)}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={levelDescriptionStyle}>
          <h3>What does {final_level} level mean?</h3>
          <p>{getLevelDescription(final_level || 'B1')}</p>
        </div>

        <div style={nextStepsStyle}>
          <h3>Recommended Next Steps</h3>
          <div style={recommendationGridStyle}>
            <div style={recommendationCardStyle}>
              <h4>🎤 Speaking Practice</h4>
              <p>Improve your fluency with targeted speaking exercises</p>
              <button
                onClick={() => navigate('/adaptive-speaking')}
                style={primaryButtonStyle}
              >
                Start Speaking Practice
              </button>
            </div>
            <div style={recommendationCardStyle}>
              <h4>📚 Vocabulary Building</h4>
              <p>Expand your vocabulary at your current level</p>
              <button
                onClick={() => navigate('/vocabulary')}
                style={primaryButtonStyle}
              >
                Practice Vocabulary
              </button>
            </div>
          </div>
        </div>

        <div style={actionButtonsStyle}>
          <button
            onClick={() => navigate('/')}
            style={primaryButtonStyle}
          >
            Continue to Dashboard
          </button>
          <button
            onClick={handleRestart}
            style={secondaryButtonStyle}
          >
            Retake Test
          </button>
        </div>
      </div>
    );
  };

  const getLevelDescription = (level: CEFRLevel): string => {
    const descriptions = {
      A1: 'You can understand and use familiar everyday expressions and very basic phrases. You can introduce yourself and ask and answer questions about personal details.',
      A2: 'You can understand sentences and frequently used expressions. You can communicate in simple and routine tasks requiring direct exchange of information.',
      B1: 'You can understand the main points of clear standard input on familiar matters. You can deal with most situations likely to arise while traveling.',
      B2: 'You can understand the main ideas of complex text. You can interact with a degree of fluency and spontaneity with native speakers.',
      C1: 'You can understand a wide range of demanding texts and recognize implicit meaning. You can express yourself fluently and spontaneously.',
      C2: 'You can understand virtually everything heard or read. You can express yourself spontaneously and precisely in complex situations.'
    };
    return descriptions[level];
  };

  // Main render logic
  if (state.matches('idle')) {
    return (
      <div style={containerStyle}>
        <div style={introStyle}>
          <h1>🌟 CEFR Placement Test</h1>
          <p>Discover your English proficiency level with our comprehensive assessment</p>
          <div style={loadingStyle}>Preparing your test...</div>
        </div>
      </div>
    );
  }

  if (state.matches('loading_items')) {
    return (
      <div style={containerStyle}>
        <div style={loadingStyle}>
          <h2>Loading Assessment Questions...</h2>
          <div style={spinnerStyle}>⏳</div>
          <p>This will just take a moment</p>
        </div>
      </div>
    );
  }

  if (state.matches('error')) {
    return (
      <div style={containerStyle}>
        <div style={errorStyle}>
          <h2>❌ Test Error</h2>
          <p>{state.context.error_message}</p>
          <button onClick={handleRestart} style={primaryButtonStyle}>
            Try Again
          </button>
          <button onClick={() => navigate('/')} style={secondaryButtonStyle}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (state.matches('completed')) {
    return (
      <div style={containerStyle}>
        {renderResults()}
      </div>
    );
  }

  if (state.matches('calculating_results')) {
    return (
      <div style={containerStyle}>
        <div style={loadingStyle}>
          <h2>🧮 Calculating Your Level...</h2>
          <div style={spinnerStyle}>⏳</div>
          <p>Analyzing your responses to determine your CEFR level</p>
        </div>
      </div>
    );
  }

  // Test in progress
  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <button
          onClick={() => navigate('/')}
          style={backButtonStyle}
        >
          ← Exit Test
        </button>
        <div style={adaptiveInfoStyle}>
          <span>Estimated Level: {state.context.adaptive_state.estimated_level}</span>
          <span>Confidence: {Math.round(state.context.adaptive_state.confidence * 100)}%</span>
        </div>
      </div>

      {renderPhaseProgress()}
      {renderCurrentItem()}

      {/* Debug information (remove in production) */}
      {process.env.NODE_ENV === 'development' && (
        <div style={debugStyle}>
          <strong>Debug Info:</strong>
          <pre>{JSON.stringify({
            state: state.value,
            phase: state.context.current_phase,
            itemIndex: state.context.current_item_index,
            estimatedLevel: state.context.adaptive_state.estimated_level,
            confidence: Math.round(state.context.adaptive_state.confidence * 100)
          }, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

// Styles
const containerStyle: React.CSSProperties = {
  maxWidth: '800px',
  margin: '0 auto',
  padding: '2rem',
  fontFamily: 'system-ui, -apple-system, sans-serif'
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '2rem',
  padding: '1rem 0',
  borderBottom: '1px solid #e0e0e0'
};

const backButtonStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #ddd',
  padding: '0.5rem 1rem',
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '0.9rem'
};

const adaptiveInfoStyle: React.CSSProperties = {
  display: 'flex',
  gap: '1rem',
  fontSize: '0.9rem',
  color: '#666'
};

const progressContainerStyle: React.CSSProperties = {
  marginBottom: '2rem',
  padding: '1rem',
  backgroundColor: '#f8f9fa',
  borderRadius: '8px'
};

const phaseInfoStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '0.5rem'
};

const progressBarStyle: React.CSSProperties = {
  width: '100%',
  height: '8px',
  backgroundColor: '#e0e0e0',
  borderRadius: '4px',
  overflow: 'hidden'
};

const progressFillStyle: React.CSSProperties = {
  height: '100%',
  backgroundColor: '#4CAF50',
  transition: 'width 0.3s ease'
};

const itemContainerStyle: React.CSSProperties = {
  backgroundColor: 'white',
  padding: '2rem',
  borderRadius: '12px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  marginBottom: '2rem'
};

const questionStyle: React.CSSProperties = {
  marginBottom: '2rem'
};

const promptStyle: React.CSSProperties = {
  fontSize: '1.2rem',
  lineHeight: '1.6',
  color: '#333',
  marginTop: '1rem'
};

const optionsContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  marginBottom: '2rem'
};

const optionButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '1rem',
  border: '2px solid #ddd',
  borderRadius: '8px',
  backgroundColor: 'white',
  cursor: 'pointer',
  textAlign: 'left',
  transition: 'all 0.2s ease',
  fontSize: '1rem'
};

const optionKeyStyle: React.CSSProperties = {
  minWidth: '30px',
  height: '30px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#f0f0f0',
  borderRadius: '50%',
  marginRight: '1rem',
  fontWeight: 'bold'
};

const optionValueStyle: React.CSSProperties = {
  flex: 1
};

const textInputStyle: React.CSSProperties = {
  padding: '0.5rem',
  border: '2px solid #4CAF50',
  borderRadius: '4px',
  fontSize: '1rem',
  margin: '0 0.5rem',
  minWidth: '100px'
};

const actionButtonsStyle: React.CSSProperties = {
  display: 'flex',
  gap: '1rem',
  justifyContent: 'center'
};

const primaryButtonStyle: React.CSSProperties = {
  padding: '0.75rem 2rem',
  fontSize: '1.1rem',
  backgroundColor: '#4CAF50',
  color: 'white',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer',
  fontWeight: 'bold'
};

const secondaryButtonStyle: React.CSSProperties = {
  padding: '0.75rem 2rem',
  fontSize: '1.1rem',
  backgroundColor: 'transparent',
  color: '#666',
  border: '2px solid #ddd',
  borderRadius: '6px',
  cursor: 'pointer'
};

const disabledButtonStyle: React.CSSProperties = {
  ...primaryButtonStyle,
  backgroundColor: '#ccc',
  cursor: 'not-allowed'
};

const loadingStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: '3rem',
  color: '#666'
};

const spinnerStyle: React.CSSProperties = {
  fontSize: '2rem',
  margin: '1rem 0'
};

const errorStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: '3rem',
  color: '#d32f2f'
};

const introStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: '3rem'
};

const resultsContainerStyle: React.CSSProperties = {
  textAlign: 'center'
};

const resultsHeaderStyle: React.CSSProperties = {
  marginBottom: '3rem'
};

const levelBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '2rem',
  backgroundColor: '#f0f8ff',
  borderRadius: '16px',
  marginTop: '1rem'
};

const levelLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.9rem',
  color: '#666',
  marginBottom: '0.5rem'
};

const levelValueStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '3rem',
  fontWeight: 'bold',
  color: '#4CAF50',
  marginBottom: '0.5rem'
};

const confidenceStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.9rem',
  color: '#666'
};

const statsGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
  gap: '1rem',
  marginBottom: '3rem'
};

const statCardStyle: React.CSSProperties = {
  padding: '1.5rem',
  backgroundColor: 'white',
  borderRadius: '8px',
  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
};

const statValueStyle: React.CSSProperties = {
  fontSize: '1.5rem',
  fontWeight: 'bold',
  color: '#4CAF50',
  marginTop: '0.5rem'
};

const skillBreakdownStyle: React.CSSProperties = {
  marginBottom: '3rem',
  textAlign: 'left'
};

const skillGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: '1rem',
  marginTop: '1rem'
};

const skillCardStyle: React.CSSProperties = {
  padding: '1rem',
  backgroundColor: '#f8f9fa',
  borderRadius: '8px',
  textAlign: 'center'
};

const skillLevelStyle: React.CSSProperties = {
  fontSize: '1.2rem',
  fontWeight: 'bold',
  color: '#4CAF50',
  margin: '0.5rem 0'
};

const skillContributionStyle: React.CSSProperties = {
  fontSize: '0.8rem',
  color: '#666'
};

const levelDescriptionStyle: React.CSSProperties = {
  marginBottom: '3rem',
  textAlign: 'left',
  padding: '2rem',
  backgroundColor: '#f8f9fa',
  borderRadius: '8px'
};

const nextStepsStyle: React.CSSProperties = {
  marginBottom: '3rem',
  textAlign: 'left'
};

const recommendationGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
  gap: '2rem',
  marginTop: '2rem'
};

const recommendationCardStyle: React.CSSProperties = {
  padding: '2rem',
  backgroundColor: 'white',
  borderRadius: '12px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  textAlign: 'center'
};

const debugStyle: React.CSSProperties = {
  marginTop: '2rem',
  padding: '1rem',
  backgroundColor: '#f0f0f0',
  borderRadius: '4px',
  fontSize: '0.8rem',
  fontFamily: 'monospace'
};