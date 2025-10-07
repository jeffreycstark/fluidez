import React, { useState } from 'react';
import { VocabularyPractice, LevelSelector } from '../components/VocabularyPractice';

export default function VocabularyPracticePage() {
  const [selectedLevel, setSelectedLevel] = useState('A1');
  const [practiceMode, setPracticeMode] = useState<'flashcard' | 'quiz' | 'writing' | 'speaking'>('flashcard');

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4">
        <h1 className="text-4xl font-bold text-center mb-8">Vocabulary Practice</h1>

        <div className="max-w-4xl mx-auto">
          {/* Level Selection */}
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Select Your Level (CEFR)</h2>
            <LevelSelector
              selectedLevel={selectedLevel}
              onLevelChange={setSelectedLevel}
            />
          </div>

          {/* Practice Mode Selection */}
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Choose Practice Mode</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <button
                onClick={() => setPracticeMode('flashcard')}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  practiceMode === 'flashcard'
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-300 hover:border-gray-400'
                }`}
              >
                <div className="text-2xl mb-2">🎴</div>
                <div className="font-semibold">Flashcards</div>
                <div className="text-sm text-gray-600">Learn with cards</div>
              </button>

              <button
                onClick={() => setPracticeMode('quiz')}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  practiceMode === 'quiz'
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-300 hover:border-gray-400'
                }`}
              >
                <div className="text-2xl mb-2">✍️</div>
                <div className="font-semibold">Quiz</div>
                <div className="text-sm text-gray-600">Test your knowledge</div>
              </button>

              <button
                onClick={() => setPracticeMode('writing')}
                disabled
                className="p-4 rounded-lg border-2 border-gray-200 opacity-50 cursor-not-allowed"
              >
                <div className="text-2xl mb-2">📝</div>
                <div className="font-semibold">Writing</div>
                <div className="text-sm text-gray-600">Coming soon</div>
              </button>

              <button
                onClick={() => setPracticeMode('speaking')}
                disabled
                className="p-4 rounded-lg border-2 border-gray-200 opacity-50 cursor-not-allowed"
              >
                <div className="text-2xl mb-2">🎤</div>
                <div className="font-semibold">Speaking</div>
                <div className="text-sm text-gray-600">Coming soon</div>
              </button>
            </div>
          </div>

          {/* Vocabulary Practice Component */}
          <VocabularyPractice
            targetLevel={selectedLevel}
            practiceMode={practiceMode}
            wordCount={20}
          />
        </div>
      </div>
    </div>
  );
}