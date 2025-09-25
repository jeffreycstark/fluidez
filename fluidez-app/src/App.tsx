import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Home } from './routes/Home';
// import { AdaptiveSpeakingFlow } from './components/AdaptiveSpeakingFlow';
import { VocabularyPractice } from './components/VocabularyPractice';
import { WritingCapture } from './components/WritingCapture';
// import { PlacementTest } from './components/PlacementTest';
// import SpeakingFlowPractice from './components/SpeakingFlowPractice';
import AdaptiveReadingQuestionFlow from './components/AdaptiveReadingQuestionFlow';
import './App.css';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        {/* <Route path="/adaptive-speaking" element={<AdaptiveSpeakingFlow />} /> */}
        <Route path="/vocabulary" element={<VocabularyPractice />} />
        <Route path="/writing" element={<WritingCapture />} />
        {/* <Route path="/speaking-flow" element={<SpeakingFlowPractice />} /> */}
        {/* <Route path="/placement-test" element={<PlacementTest />} /> */}
        <Route path="/adaptive-reading" element={<AdaptiveReadingQuestionFlow />} />
        <Route path="/results/:attemptId" element={<ResultsPlaceholder />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}

// Placeholder components for future implementation
function ResultsPlaceholder() {
  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>📈 Results Dashboard</h1>
      <p>Detailed assessment results coming soon!</p>
      <a href="/" style={{ color: '#4CAF50' }}>← Back to Home</a>
    </div>
  );
}

function NotFound() {
  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>404 - Page Not Found</h1>
      <p>The requested page doesn't exist.</p>
      <a href="/" style={{ color: '#4CAF50' }}>← Back to Home</a>
    </div>
  );
}

export default App;