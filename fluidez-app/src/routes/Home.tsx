import { Link } from 'react-router-dom';

export function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-800 mb-4">
            🌟 Fluidez
          </h1>
          <p className="text-xl text-gray-600 mb-6">
            Intelligent Language Assessment & Tutoring Platform
          </p>
          <p className="text-lg text-gray-500 max-w-2xl mx-auto">
            Experience adaptive learning with real-time speech analysis, personalized interventions,
            and comprehensive CEFR-aligned language assessment.
          </p>
        </div>

        {/* Feature Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">

          {/* Adaptive Speaking Practice */}
          <Link
            to="/adaptive-speaking"
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow duration-300 cursor-pointer group"
          >
            <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">🎤</div>
            <h3 className="text-xl font-bold text-gray-800 mb-3">Adaptive Speaking</h3>
            <p className="text-gray-600 mb-4">
              Real-time speech analysis with intelligent interventions based on your speaking patterns.
            </p>
            <div className="text-blue-600 font-medium">Try Now →</div>
          </Link>

          {/* Vocabulary Practice */}
          <Link
            to="/vocabulary"
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow duration-300 cursor-pointer group"
          >
            <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">📚</div>
            <h3 className="text-xl font-bold text-gray-800 mb-3">Vocabulary Mastery</h3>
            <p className="text-gray-600 mb-4">
              Interactive vocabulary practice with contextual definitions and smart repetition.
            </p>
            <div className="text-blue-600 font-medium">Practice Now →</div>
          </Link>

          {/* Placement Test */}
          <Link
            to="/placement-test"
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow duration-300 cursor-pointer group"
          >
            <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">📊</div>
            <h3 className="text-xl font-bold text-gray-800 mb-3">CEFR Assessment</h3>
            <p className="text-gray-600 mb-4">
              Comprehensive placement test to determine your current language level (A1-C2).
            </p>
            <div className="text-blue-600 font-medium">Start Test →</div>
          </Link>

          {/* Speaking Flow */}
          <Link
            to="/speaking-flow"
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow duration-300 cursor-pointer group"
          >
            <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">🎯</div>
            <h3 className="text-xl font-bold text-gray-800 mb-3">Fluency Training</h3>
            <p className="text-gray-600 mb-4">
              Structured speaking practice with pause coaching and fluency improvement.
            </p>
            <div className="text-blue-600 font-medium">Practice →</div>
          </Link>

          {/* Reading Comprehension */}
          <Link
            to="/adaptive-reading"
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow duration-300 cursor-pointer group"
          >
            <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">📖</div>
            <h3 className="text-xl font-bold text-gray-800 mb-3">Reading Comprehension</h3>
            <p className="text-gray-600 mb-4">
              Adaptive reading passages with AI-generated questions and automatic difficulty adjustment.
            </p>
            <div className="text-blue-600 font-medium">Start Reading →</div>
          </Link>

          {/* Writing Assessment */}
          <div className="bg-gray-100 rounded-xl shadow-lg p-6 cursor-not-allowed group opacity-60">
            <div className="text-4xl mb-4">✍️</div>
            <h3 className="text-xl font-bold text-gray-800 mb-3">Writing Assessment</h3>
            <p className="text-gray-600 mb-4">
              Automated essay scoring with grammar analysis and style feedback.
            </p>
            <div className="text-gray-400 font-medium">Coming Soon</div>
          </div>
        </div>

        {/* Features Overview */}
        <div className="mt-16 bg-white rounded-xl shadow-lg p-8 max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">Why Choose Fluidez?</h2>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="flex items-start space-x-4">
              <div className="text-2xl">🧠</div>
              <div>
                <h4 className="font-bold text-gray-800 mb-2">AI-Powered Adaptation</h4>
                <p className="text-gray-600 text-sm">
                  Our system analyzes your speech patterns in real-time and provides targeted interventions.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className="text-2xl">🎯</div>
              <div>
                <h4 className="font-bold text-gray-800 mb-2">CEFR-Aligned</h4>
                <p className="text-gray-600 text-sm">
                  All assessments align with Common European Framework standards (A1-C2).
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className="text-2xl">⚡</div>
              <div>
                <h4 className="font-bold text-gray-800 mb-2">Real-time Feedback</h4>
                <p className="text-gray-600 text-sm">
                  Get immediate insights on vocabulary usage, fluency, and pronunciation.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className="text-2xl">📈</div>
              <div>
                <h4 className="font-bold text-gray-800 mb-2">Progress Tracking</h4>
                <p className="text-gray-600 text-sm">
                  Comprehensive analytics to track your language learning journey over time.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Call to Action */}
        <div className="mt-12 text-center">
          <Link
            to="/placement-test"
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-8 rounded-lg text-lg transition-colors duration-300 shadow-lg hover:shadow-xl"
          >
            Start Your Language Assessment
          </Link>
          <p className="text-gray-500 mt-4">
            Take our comprehensive placement test to get started
          </p>
        </div>
      </div>
    </div>
  );
}