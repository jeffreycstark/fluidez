/**
 * TextComplexityAnalyzer Component
 * React component for demonstrating real-time text complexity analysis
 */

import React, { useState, useMemo } from 'react';
import { analyzeTextComplexity, type TextComplexity, type CEFRLevel } from '../lib/textComplexityEngine';

interface TextComplexityAnalyzerProps {
  initialText?: string;
  targetLevel?: CEFRLevel;
}

const SAMPLE_TEXTS: Record<CEFRLevel, string> = {
  A1: "Hello, my name is Maria. I am from Spain. I like to eat pizza and drink coffee. Today is a sunny day.",
  A2: "Last weekend, I went to the beach with my friends. We played volleyball and swam in the ocean. The weather was perfect for outdoor activities.",
  B1: "Environmental protection has become increasingly important. Many countries are implementing policies to reduce pollution and protect natural resources for future generations.",
  B2: "The digital revolution has transformed communication and business practices. Organizations must balance technological innovation with privacy concerns and ethical considerations.",
  C1: "Contemporary research demonstrates that multilingual individuals exhibit enhanced cognitive flexibility and superior executive function compared to monolingual counterparts.",
  C2: "The epistemological foundations of postmodern discourse reveal inherent contradictions in traditional paradigms of objective truth and empirical verification."
};

const CEFR_COLORS: Record<CEFRLevel, string> = {
  A1: 'bg-green-100 text-green-800',
  A2: 'bg-green-200 text-green-900',
  B1: 'bg-yellow-100 text-yellow-800',
  B2: 'bg-yellow-200 text-yellow-900',
  C1: 'bg-red-100 text-red-800',
  C2: 'bg-red-200 text-red-900'
};

export function TextComplexityAnalyzer({
  initialText = SAMPLE_TEXTS.B1,
  targetLevel = 'B1'
}: TextComplexityAnalyzerProps) {
  const [inputText, setInputText] = useState<string>(initialText);
  const [analysisTarget, setAnalysisTarget] = useState<CEFRLevel>(targetLevel);

  // Real-time analysis with memoization for performance
  const analysis = useMemo<TextComplexity>(() => {
    if (!inputText.trim()) {
      return {
        overall_level: 'A1',
        confidence: 0,
        complexity_score: 0,
        dimensions: { lexical: 0, syntactic: 0, semantic: 0, discourse: 0 },
        metrics: {} as any,
        recommendations: ['Enter text to analyze']
      };
    }
    return analyzeTextComplexity(inputText);
  }, [inputText]);

  const isAppropriateLevel = useMemo(() => {
    const levels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const currentIndex = levels.indexOf(analysis.overall_level);
    const targetIndex = levels.indexOf(analysisTarget);
    return Math.abs(currentIndex - targetIndex) <= 1; // Allow ±1 level tolerance
  }, [analysis.overall_level, analysisTarget]);

  const handleSampleLoad = (level: CEFRLevel) => {
    setInputText(SAMPLE_TEXTS[level]);
    setAnalysisTarget(level);
  };

  const getDimensionColor = (value: number) => {
    if (value < 0.3) return 'bg-green-400';
    if (value < 0.6) return 'bg-yellow-400';
    return 'bg-red-400';
  };

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          🎯 Text Complexity Analyzer
        </h2>
        <p className="text-gray-600">
          Real-time CEFR-aligned text analysis for adaptive reading assessment
        </p>
      </div>

      {/* Sample Text Buttons */}
      <div className="mb-4">
        <p className="text-sm font-medium text-gray-700 mb-2">Load sample texts:</p>
        <div className="flex flex-wrap gap-2">
          {Object.keys(SAMPLE_TEXTS).map((level) => (
            <button
              key={level}
              onClick={() => handleSampleLoad(level as CEFRLevel)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                CEFR_COLORS[level as CEFRLevel]
              } hover:opacity-80`}
            >
              {level} Sample
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Section */}
        <div className="space-y-4">
          <div>
            <label htmlFor="text-input" className="block text-sm font-medium text-gray-700 mb-2">
              Text to Analyze
            </label>
            <textarea
              id="text-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Enter text to analyze for CEFR complexity..."
              rows={8}
              className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
            />
            <p className="text-xs text-gray-500 mt-1">
              {inputText.length} characters | {inputText.split(/\s+/).filter(w => w.length > 0).length} words
            </p>
          </div>

          <div>
            <label htmlFor="target-level" className="block text-sm font-medium text-gray-700 mb-2">
              Target CEFR Level
            </label>
            <select
              id="target-level"
              value={analysisTarget}
              onChange={(e) => setAnalysisTarget(e.target.value as CEFRLevel)}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {Object.keys(SAMPLE_TEXTS).map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Analysis Results */}
        <div className="space-y-4">
          {/* CEFR Level Result */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-gray-900">Analysis Results</h3>
              {isAppropriateLevel ? (
                <span className="text-green-600 text-sm font-medium">✅ Appropriate Level</span>
              ) : (
                <span className="text-yellow-600 text-sm font-medium">⚠️ Level Mismatch</span>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">CEFR Level:</span>
                <span className={`px-2 py-1 rounded text-sm font-medium ${CEFR_COLORS[analysis.overall_level]}`}>
                  {analysis.overall_level}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Confidence:</span>
                <span className="text-sm text-gray-900">
                  {(analysis.confidence * 100).toFixed(1)}%
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Complexity Score:</span>
                <span className="text-sm text-gray-900">
                  {analysis.complexity_score.toFixed(3)}
                </span>
              </div>
            </div>
          </div>

          {/* Complexity Dimensions */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="text-md font-semibold text-gray-900 mb-3">Complexity Dimensions</h4>
            <div className="space-y-2">
              {Object.entries(analysis.dimensions).map(([dimension, value]) => (
                <div key={dimension} className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700 capitalize">
                    {dimension}:
                  </span>
                  <div className="flex items-center space-x-2">
                    <div className="w-20 bg-gray-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${getDimensionColor(value)}`}
                        style={{ width: `${Math.min(value * 100, 100)}%` }}
                      ></div>
                    </div>
                    <span className="text-sm text-gray-900 w-12">
                      {value.toFixed(3)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Key Metrics */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="text-md font-semibold text-gray-900 mb-3">Key Metrics</h4>
            <div className="text-xs space-y-1 text-gray-600">
              <div>Vocabulary Difficulty: {analysis.metrics.vocabulary_difficulty?.toFixed(3) || 'N/A'}</div>
              <div>Academic Words: {((analysis.metrics.academic_word_ratio || 0) * 100).toFixed(1)}%</div>
              <div>Avg Sentence Length: {analysis.metrics.average_sentence_length?.toFixed(1) || 'N/A'} words</div>
              <div>Syntactic Complexity: {analysis.metrics.syntactic_complexity_index?.toFixed(3) || 'N/A'}</div>
            </div>
          </div>

          {/* Recommendations */}
          {analysis.recommendations && analysis.recommendations.length > 0 && (
            <div className="bg-blue-50 p-4 rounded-lg">
              <h4 className="text-md font-semibold text-gray-900 mb-3">💡 Recommendations</h4>
              <ul className="text-sm text-gray-700 space-y-1">
                {analysis.recommendations.slice(0, 3).map((rec, index) => (
                  <li key={index} className="flex items-start">
                    <span className="text-blue-500 mr-2">•</span>
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Integration Notes */}
      <div className="mt-6 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded">
        <h4 className="text-sm font-semibold text-yellow-800 mb-2">📚 Reading Assessment Integration</h4>
        <p className="text-xs text-yellow-700">
          This analyzer can be integrated with adaptive reading systems to automatically adjust text difficulty
          based on learner proficiency, provide real-time complexity feedback, and recommend content modifications
          for optimal learning outcomes.
        </p>
      </div>
    </div>
  );
}

export default TextComplexityAnalyzer;