import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { AdaptiveSpeakingFlow } from './components/AdaptiveSpeakingFlow';
import { VocabularyPractice } from './components/VocabularyPractice';
import { WritingCapture } from './components/WritingCapture';
import { Results } from './components/Results';

function Home() {
  return (
    <div style={{
      maxWidth: '800px',
      margin: '0 auto',
      padding: '2rem',
      textAlign: 'center'
    }}>
      <h1>🌊 Fluidez Language Assessment</h1>
      <p style={{ fontSize: '1.2rem', color: '#666', marginBottom: '2rem' }}>
        Comprehensive language skills evaluation with adaptive learning
      </p>
      
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '1.5rem',
        marginTop: '3rem'
      }}>
        <Link to="/speaking" style={cardLinkStyle}>
          <div style={cardStyle}>
            <div style={iconStyle}>🎤</div>
            <h3>Speaking Practice</h3>
            <p>Adaptive speaking flow with real-time feedback</p>
          </div>
        </Link>
        
        <Link to="/vocabulary" style={cardLinkStyle}>
          <div style={cardStyle}>
            <div style={iconStyle}>📚</div>
            <h3>Vocabulary</h3>
            <p>CEFR-based vocabulary exercises</p>
          </div>
        </Link>
        
        <Link to="/writing" style={cardLinkStyle}>
          <div style={cardStyle}>
            <div style={iconStyle}>✍️</div>
            <h3>Writing</h3>
            <p>Handwriting capture and analysis</p>
          </div>
        </Link>
        
        <Link to="/results/demo" style={cardLinkStyle}>
          <div style={cardStyle}>
            <div style={iconStyle}>📊</div>
            <h3>View Results</h3>
            <p>Assessment summary and export</p>
          </div>
        </Link>
      </div>
    </div>
  );
}

function App() {
  return (
    <Router>
      <div style={{ minHeight: '100vh', backgroundColor: '#F5F5F5' }}>
        <nav style={navStyle}>
          <Link to="/" style={navLinkStyle}>🏠 Home</Link>
          <Link to="/speaking" style={navLinkStyle}>🎤 Speaking</Link>
          <Link to="/vocabulary" style={navLinkStyle}>📚 Vocabulary</Link>
          <Link to="/writing" style={navLinkStyle}>✍️ Writing</Link>
        </nav>
        
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/speaking" element={<AdaptiveSpeakingFlow />} />
          <Route path="/vocabulary" element={<VocabularyPractice />} />
          <Route path="/writing" element={<WritingCapture />} />
          <Route path="/results/:attemptId" element={<Results />} />
        </Routes>
      </div>
    </Router>
  );
}

// Styles
const navStyle: React.CSSProperties = {
  backgroundColor: 'white',
  padding: '1rem 2rem',
  boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  display: 'flex',
  gap: '2rem',
  marginBottom: '2rem'
};

const navLinkStyle: React.CSSProperties = {
  textDecoration: 'none',
  color: '#333',
  fontWeight: '500',
  fontSize: '1.1rem',
  transition: 'color 0.2s'
};

const cardLinkStyle: React.CSSProperties = {
  textDecoration: 'none',
  color: 'inherit'
};

const cardStyle: React.CSSProperties = {
  backgroundColor: 'white',
  borderRadius: '12px',
  padding: '2rem',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  transition: 'transform 0.2s, box-shadow 0.2s',
  cursor: 'pointer'
};

const iconStyle: React.CSSProperties = {
  fontSize: '3rem',
  marginBottom: '1rem'
};

export default App;