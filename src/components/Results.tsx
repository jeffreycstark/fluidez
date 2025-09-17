import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

interface Event {
  id: string;
  attempt_id: string;
  t: number;
  type: string;
  payload: any;
  created_at: string;
}

interface SkillLevel {
  skill: string;
  level: string;
  score: number;
  details: any;
}

interface ResultsSummary {
  attemptId: string;
  duration: number;
  skillLevels: SkillLevel[];
  metrics: {
    pauseRatio?: number;
    ttr?: number;
    wpm?: number;
    vocabularyHits?: number;
    repeatedWords?: string[];
  };
  events: Event[];
}

export function Results() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<ResultsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (attemptId) {
      loadAttemptData(attemptId);
    }
  }, [attemptId]);

  const loadAttemptData = async (id: string) => {
    try {
      setLoading(true);
      
      // Fetch attempt data
      const { data: attempt, error: attemptError } = await supabase
        .from('attempts')
        .select('*')
        .eq('id', id)
        .single();

      if (attemptError) throw attemptError;

      // Fetch all events for this attempt
      const { data: events, error: eventsError } = await supabase
        .from('events')
        .select('*')
        .eq('attempt_id', id)
        .order('t', { ascending: true });

      if (eventsError) throw eventsError;

      // Process events to compute summary
      const processedSummary = processEvents(id, events || [], attempt);
      setSummary(processedSummary);
    } catch (err) {
      console.error('Error loading results:', err);
      setError('Failed to load results');
    } finally {
      setLoading(false);
    }
  };

  const processEvents = (attemptId: string, events: Event[], attempt: any): ResultsSummary => {
    // Extract metrics from events
    let pauseRatio: number | undefined;
    let ttr: number | undefined;
    let wpm: number | undefined;
    let vocabularyHits = 0;
    let repeatedWords: string[] = [];
    let duration = 0;

    // Process each event type
    events.forEach(event => {
      if (event.type === 'recording_complete' && event.payload) {
        pauseRatio = event.payload.pauseRatio || pauseRatio;
        duration = Math.max(duration, event.t || 0);
      }
      
      if (event.type === 'nlp_metrics' && event.payload.nlp_metrics) {
        const metrics = event.payload.nlp_metrics;
        ttr = metrics.ttr || ttr;
        wpm = metrics.wpm || wpm;
        repeatedWords = metrics.repeated_words || repeatedWords;
      }

      if (event.type === 'vocabulary_result' && event.payload) {
        if (event.payload.correct) vocabularyHits++;
      }
    });

    // Calculate skill levels based on metrics
    const skillLevels = calculateSkillLevels({
      pauseRatio,
      ttr,
      wpm,
      vocabularyHits,
      events
    });

    return {
      attemptId,
      duration,
      skillLevels,
      metrics: {
        pauseRatio,
        ttr,
        wpm,
        vocabularyHits,
        repeatedWords
      },
      events
    };
  };

  const calculateSkillLevels = (data: any): SkillLevel[] => {
    const levels: SkillLevel[] = [];

    // Speaking skill based on fluency metrics
    if (data.pauseRatio !== undefined || data.wpm !== undefined) {
      const pauseScore = data.pauseRatio ? (1 - data.pauseRatio) * 100 : 50;
      const wpmScore = data.wpm ? Math.min(data.wpm / 150 * 100, 100) : 50;
      const speakingScore = (pauseScore + wpmScore) / 2;
      
      levels.push({
        skill: 'Speaking',
        level: getLevel(speakingScore),
        score: Math.round(speakingScore),
        details: {
          pauseRatio: data.pauseRatio,
          wpm: data.wpm
        }
      });
    }

    // Vocabulary skill based on diversity and hits
    if (data.ttr !== undefined || data.vocabularyHits > 0) {
      const ttrScore = data.ttr ? data.ttr * 100 : 50;
      const vocabScore = Math.min(data.vocabularyHits * 10, 100);
      const vocabularyScore = (ttrScore + vocabScore) / 2;
      
      levels.push({
        skill: 'Vocabulary',
        level: getLevel(vocabularyScore),
        score: Math.round(vocabularyScore),
        details: {
          ttr: data.ttr,
          vocabularyHits: data.vocabularyHits
        }
      });
    }

    // Writing skill (if writing events exist)
    const writingEvents = data.events.filter((e: Event) => 
      e.type === 'writing_complete' || e.type === 'scan_uploaded'
    );
    if (writingEvents.length > 0) {
      levels.push({
        skill: 'Writing',
        level: 'A2', // Placeholder - would need proper scoring
        score: 60,
        details: {
          samplesUploaded: writingEvents.length
        }
      });
    }

    // Reading skill (if reading events exist)
    const readingEvents = data.events.filter((e: Event) => 
      e.type === 'reading_complete' || e.type === 'comprehension_result'
    );
    if (readingEvents.length > 0) {
      const correctAnswers = readingEvents.filter(e => e.payload?.correct).length;
      const readingScore = (correctAnswers / readingEvents.length) * 100;
      
      levels.push({
        skill: 'Reading',
        level: getLevel(readingScore),
        score: Math.round(readingScore),
        details: {
          correctAnswers,
          totalQuestions: readingEvents.length
        }
      });
    }

    return levels;
  };

  // Map score to CEFR level (simplified band thresholds)
  const getLevel = (score: number): string => {
    if (score >= 85) return 'B1';
    if (score >= 70) return 'A2+';
    if (score >= 55) return 'A2';
    if (score >= 40) return 'A1+';
    return 'A1';
  };

  const exportJSON = () => {
    if (!summary) return;

    const exportData = {
      timestamp: new Date().toISOString(),
      attemptId: summary.attemptId,
      duration: summary.duration,
      skillLevels: summary.skillLevels,
      metrics: summary.metrics,
      eventCount: summary.events.length,
      events: summary.events.map(e => ({
        type: e.type,
        timestamp: e.t,
        payload: e.payload
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fluidez-results-${summary.attemptId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sendToMoodle = () => {
    // Stub for Moodle integration
    alert('Moodle integration coming soon! This will send results to your LMS.');
    console.log('Would send to Moodle:', summary);
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={loadingStyle}>Loading results...</div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div style={containerStyle}>
        <div style={errorStyle}>
          <h2>Error Loading Results</h2>
          <p>{error || 'No results found'}</p>
          <button onClick={() => navigate('/')} style={buttonStyle}>
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <h1>📊 Assessment Results</h1>
        <p style={subtitleStyle}>Diagnostic Summary for Session {summary.attemptId.slice(0, 8)}</p>
      </div>

      <div style={skillsGridStyle}>
        {summary.skillLevels.map(skill => (
          <div key={skill.skill} style={skillCardStyle}>
            <h3 style={skillNameStyle}>{skill.skill}</h3>
            <div style={levelBadgeStyle(skill.level)}>
              {skill.level}
            </div>
            <div style={scoreStyle}>{skill.score}%</div>
            <div style={detailsStyle}>
              {Object.entries(skill.details).map(([key, value]) => (
                <div key={key} style={detailRowStyle}>
                  <span>{formatDetailKey(key)}:</span>
                  <span>{formatDetailValue(value)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div style={metricsCardStyle}>
        <h3>Overall Metrics</h3>
        <div style={metricsGridStyle}>
          {summary.metrics.pauseRatio !== undefined && (
            <div style={metricStyle}>
              <span style={metricLabelStyle}>Pause Ratio</span>
              <span style={metricValueStyle}>
                {(summary.metrics.pauseRatio * 100).toFixed(1)}%
              </span>
            </div>
          )}
          {summary.metrics.ttr !== undefined && (
            <div style={metricStyle}>
              <span style={metricLabelStyle}>Vocabulary Diversity (TTR)</span>
              <span style={metricValueStyle}>
                {(summary.metrics.ttr * 100).toFixed(1)}%
              </span>
            </div>
          )}
          {summary.metrics.wpm !== undefined && (
            <div style={metricStyle}>
              <span style={metricLabelStyle}>Words Per Minute</span>
              <span style={metricValueStyle}>
                {Math.round(summary.metrics.wpm)}
              </span>
            </div>
          )}
          {summary.metrics.vocabularyHits !== undefined && (
            <div style={metricStyle}>
              <span style={metricLabelStyle}>Vocabulary Correct</span>
              <span style={metricValueStyle}>
                {summary.metrics.vocabularyHits}
              </span>
            </div>
          )}
        </div>

        {summary.metrics.repeatedWords && summary.metrics.repeatedWords.length > 0 && (
          <div style={repeatedWordsStyle}>
            <strong>Frequently Used Words:</strong> {summary.metrics.repeatedWords.join(', ')}
          </div>
        )}
      </div>

      <div style={actionsStyle}>
        <button onClick={exportJSON} style={primaryButtonStyle}>
          📥 Download JSON Report
        </button>
        <button onClick={sendToMoodle} style={secondaryButtonStyle}>
          📚 Send to Moodle
        </button>
        <button onClick={() => navigate('/')} style={tertiaryButtonStyle}>
          🏠 New Assessment
        </button>
      </div>

      <div style={footerStyle}>
        <p>Session Duration: {Math.round(summary.duration / 60)} minutes</p>
        <p>Total Events Recorded: {summary.events.length}</p>
      </div>
    </div>
  );
}

// Helper functions
const formatDetailKey = (key: string): string => {
  return key.replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^./, str => str.toUpperCase());
};

const formatDetailValue = (value: any): string => {
  if (typeof value === 'number') {
    return value < 1 ? `${(value * 100).toFixed(1)}%` : value.toFixed(1);
  }
  return String(value);
};

// Styles
const containerStyle: React.CSSProperties = {
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '2rem'
};

const headerStyle: React.CSSProperties = {
  textAlign: 'center',
  marginBottom: '3rem'
};

const subtitleStyle: React.CSSProperties = {
  color: '#666',
  fontSize: '1.1rem',
  marginTop: '0.5rem'
};

const loadingStyle: React.CSSProperties = {
  textAlign: 'center',
  fontSize: '1.5rem',
  padding: '4rem',
  color: '#666'
};

const errorStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: '3rem',
  backgroundColor: '#FEE',
  borderRadius: '12px'
};

const skillsGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
  gap: '1.5rem',
  marginBottom: '2rem'
};

const skillCardStyle: React.CSSProperties = {
  backgroundColor: 'white',
  borderRadius: '12px',
  padding: '1.5rem',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  textAlign: 'center'
};

const skillNameStyle: React.CSSProperties = {
  marginBottom: '1rem',
  color: '#333'
};

const levelBadgeStyle = (level: string): React.CSSProperties => ({
  display: 'inline-block',
  padding: '0.5rem 1.5rem',
  borderRadius: '20px',
  fontSize: '1.5rem',
  fontWeight: 'bold',
  backgroundColor: level.startsWith('B') ? '#4CAF50' : 
                   level.includes('+') ? '#FFC107' : '#2196F3',
  color: 'white',
  marginBottom: '0.5rem'
});

const scoreStyle: React.CSSProperties = {
  fontSize: '2rem',
  fontWeight: 'bold',
  color: '#333',
  marginBottom: '1rem'
};

const detailsStyle: React.CSSProperties = {
  fontSize: '0.9rem',
  color: '#666',
  textAlign: 'left'
};

const detailRowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  marginBottom: '0.25rem'
};

const metricsCardStyle: React.CSSProperties = {
  backgroundColor: '#F8F9FA',
  borderRadius: '12px',
  padding: '2rem',
  marginBottom: '2rem'
};

const metricsGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: '1.5rem',
  marginTop: '1rem'
};

const metricStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center'
};

const metricLabelStyle: React.CSSProperties = {
  fontSize: '0.9rem',
  color: '#666',
  marginBottom: '0.25rem'
};

const metricValueStyle: React.CSSProperties = {
  fontSize: '1.5rem',
  fontWeight: 'bold',
  color: '#333'
};

const repeatedWordsStyle: React.CSSProperties = {
  marginTop: '1.5rem',
  padding: '1rem',
  backgroundColor: '#FFF3CD',
  borderRadius: '8px',
  fontSize: '0.95rem'
};

const actionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: '1rem',
  justifyContent: 'center',
  marginBottom: '2rem',
  flexWrap: 'wrap'
};

const buttonStyle: React.CSSProperties = {
  padding: '0.75rem 2rem',
  fontSize: '1rem',
  borderRadius: '6px',
  border: 'none',
  cursor: 'pointer',
  transition: 'all 0.2s'
};

const primaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: '#4CAF50',
  color: 'white'
};

const secondaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: '#2196F3',
  color: 'white'
};

const tertiaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: '#6C757D',
  color: 'white'
};

const footerStyle: React.CSSProperties = {
  textAlign: 'center',
  color: '#666',
  fontSize: '0.9rem',
  marginTop: '3rem',
  paddingTop: '2rem',
  borderTop: '1px solid #E0E0E0'
};