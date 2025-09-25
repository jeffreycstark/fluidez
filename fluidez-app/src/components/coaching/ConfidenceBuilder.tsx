/**
 * ConfidenceBuilder Component
 *
 * Interactive confidence-building exercise with positive reinforcement
 * and motivation techniques for language learners.
 */

import React, { useState, useEffect } from 'react';
import { CEFRLevel } from '../../lib/cefrEngine';

export interface ConfidenceBuilderProps {
  level: CEFRLevel;
  onComplete: () => void;
  onSkip: () => void;
  autoStart?: boolean;
}

interface AffirmationStep {
  id: string;
  text: string;
  action: 'read' | 'repeat' | 'visualize' | 'affirm';
  duration: number;
  icon: string;
}

interface ConfidenceState {
  currentStep: number;
  isActive: boolean;
  stepProgress: number;
  totalProgress: number;
  completedAffirmations: number;
}

const LEVEL_AFFIRMATIONS: Record<CEFRLevel, AffirmationStep[]> = {
  A1: [
    {
      id: 'a1_start',
      text: 'Every word I speak is progress. I am learning and growing.',
      action: 'read',
      duration: 5,
      icon: '🌱'
    },
    {
      id: 'a1_courage',
      text: 'I have the courage to make mistakes and learn from them.',
      action: 'repeat',
      duration: 6,
      icon: '💪'
    },
    {
      id: 'a1_patience',
      text: 'I am patient with myself as I build my speaking skills.',
      action: 'visualize',
      duration: 5,
      icon: '🧘'
    },
    {
      id: 'a1_celebration',
      text: 'I celebrate every small victory in my language journey.',
      action: 'affirm',
      duration: 4,
      icon: '🎉'
    }
  ],

  A2: [
    {
      id: 'a2_communication',
      text: 'I can communicate my ideas clearly and effectively.',
      action: 'read',
      duration: 5,
      icon: '💬'
    },
    {
      id: 'a2_improvement',
      text: 'Each conversation makes me more confident and fluent.',
      action: 'repeat',
      duration: 6,
      icon: '📈'
    },
    {
      id: 'a2_connection',
      text: 'I connect with others through my growing language skills.',
      action: 'visualize',
      duration: 5,
      icon: '🤝'
    },
    {
      id: 'a2_pride',
      text: 'I am proud of my progress and excited for what\'s next.',
      action: 'affirm',
      duration: 4,
      icon: '✨'
    }
  ],

  B1: [
    {
      id: 'b1_fluency',
      text: 'My fluency grows stronger with each speaking opportunity.',
      action: 'read',
      duration: 5,
      icon: '🌊'
    },
    {
      id: 'b1_expression',
      text: 'I express complex thoughts with increasing confidence.',
      action: 'repeat',
      duration: 6,
      icon: '💡'
    },
    {
      id: 'b1_natural',
      text: 'Speaking feels more natural and effortless each day.',
      action: 'visualize',
      duration: 5,
      icon: '🦋'
    },
    {
      id: 'b1_achievement',
      text: 'I am achieving real fluency and it shows in my speech.',
      action: 'affirm',
      duration: 4,
      icon: '🏆'
    }
  ],

  B2: [
    {
      id: 'b2_sophistication',
      text: 'I communicate with sophistication and nuanced understanding.',
      action: 'read',
      duration: 5,
      icon: '🎭'
    },
    {
      id: 'b2_adaptability',
      text: 'I adapt my speaking style to any situation with ease.',
      action: 'repeat',
      duration: 6,
      icon: '🔄'
    },
    {
      id: 'b2_mastery',
      text: 'I am approaching mastery and my skills are impressive.',
      action: 'visualize',
      duration: 5,
      icon: '👑'
    },
    {
      id: 'b2_confidence',
      text: 'My confidence in complex discussions continues to grow.',
      action: 'affirm',
      duration: 4,
      icon: '🚀'
    }
  ],

  C1: [
    {
      id: 'c1_proficiency',
      text: 'I speak with near-native proficiency and natural flow.',
      action: 'read',
      duration: 5,
      icon: '🌟'
    },
    {
      id: 'c1_precision',
      text: 'My language is precise, nuanced, and highly effective.',
      action: 'repeat',
      duration: 6,
      icon: '🎯'
    },
    {
      id: 'c1_excellence',
      text: 'I embody excellence in communication across all contexts.',
      action: 'visualize',
      duration: 5,
      icon: '💎'
    },
    {
      id: 'c1_inspiration',
      text: 'My advanced skills inspire and help others in their journey.',
      action: 'affirm',
      duration: 4,
      icon: '🌈'
    }
  ],

  C2: [
    {
      id: 'c2_mastery',
      text: 'I have achieved mastery and speak with complete fluency.',
      action: 'read',
      duration: 5,
      icon: '👑'
    },
    {
      id: 'c2_artistry',
      text: 'My language use is artful, sophisticated, and inspiring.',
      action: 'repeat',
      duration: 6,
      icon: '🎨'
    },
    {
      id: 'c2_leadership',
      text: 'I lead by example and mentor others with my expertise.',
      action: 'visualize',
      duration: 5,
      icon: '🌟'
    },
    {
      id: 'c2_legacy',
      text: 'My language mastery opens doors and creates opportunities.',
      action: 'affirm',
      duration: 4,
      icon: '🚪'
    }
  ]
};

export const ConfidenceBuilder: React.FC<ConfidenceBuilderProps> = ({
  level,
  onComplete,
  onSkip,
  autoStart = true
}) => {
  const [affirmations] = useState(LEVEL_AFFIRMATIONS[level]);
  const [confidenceState, setConfidenceState] = useState<ConfidenceState>({
    currentStep: 0,
    isActive: false,
    stepProgress: 0,
    totalProgress: 0,
    completedAffirmations: 0
  });

  const [stepTimer, setStepTimer] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (autoStart) {
      handleStart();
    }

    return () => {
      if (stepTimer) {
        clearTimeout(stepTimer);
      }
    };
  }, [autoStart]);

  const handleStart = () => {
    setConfidenceState(prev => ({
      ...prev,
      isActive: true,
      currentStep: 0,
      stepProgress: 0,
      totalProgress: 0,
      completedAffirmations: 0
    }));
    startStep(0);
  };

  const handleStop = () => {
    setConfidenceState(prev => ({ ...prev, isActive: false }));
    if (stepTimer) {
      clearTimeout(stepTimer);
      setStepTimer(null);
    }
  };

  const startStep = (stepIndex: number) => {
    if (stepIndex >= affirmations.length) {
      handleComplete();
      return;
    }

    const step = affirmations[stepIndex];
    const startTime = Date.now();

    const updateProgress = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      const progress = Math.min(elapsed / step.duration, 1);

      setConfidenceState(prev => ({
        ...prev,
        currentStep: stepIndex,
        stepProgress: progress,
        totalProgress: (stepIndex + progress) / affirmations.length
      }));

      if (progress < 1) {
        setStepTimer(setTimeout(updateProgress, 100));
      } else {
        // Step completed
        setConfidenceState(prev => ({
          ...prev,
          completedAffirmations: prev.completedAffirmations + 1
        }));

        // Move to next step after a brief pause
        setStepTimer(setTimeout(() => startStep(stepIndex + 1), 500));
      }
    };

    updateProgress();
  };

  const handleComplete = () => {
    handleStop();
    onComplete();
  };

  const handleSkipStep = () => {
    if (stepTimer) {
      clearTimeout(stepTimer);
    }
    startStep(confidenceState.currentStep + 1);
  };

  const getStepInstructions = (action: string) => {
    const instructions = {
      read: 'Read this affirmation quietly to yourself',
      repeat: 'Say this affirmation out loud',
      visualize: 'Close your eyes and visualize this statement',
      affirm: 'Feel the truth of this statement in your heart'
    };
    return instructions[action as keyof typeof instructions] || 'Focus on this message';
  };

  const getCurrentStep = () => {
    return affirmations[confidenceState.currentStep] || affirmations[0];
  };

  const renderProgressCircle = () => {
    const { stepProgress } = confidenceState;
    const circumference = 2 * Math.PI * 45;
    const strokeDashoffset = circumference - (stepProgress * circumference);

    return (
      <div className="relative w-32 h-32 mx-auto mb-6">
        <svg className="transform -rotate-90 w-32 h-32">
          <circle
            cx="64"
            cy="64"
            r="45"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-gray-200"
          />
          <circle
            cx="64"
            cy="64"
            r="45"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="text-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
            style={{ stroke: 'url(#confidenceGradient)' }}
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center text-4xl">
          {getCurrentStep().icon}
        </div>

        <svg width="0" height="0">
          <defs>
            <linearGradient id="confidenceGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  };

  const currentStep = getCurrentStep();

  return (
    <div className="text-center max-w-md mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-800 mb-2">Confidence Building</h3>
        <p className="text-gray-600 text-sm mb-4">
          Positive affirmations for {level} level learners
        </p>
        <div className="flex justify-center items-center space-x-4 text-sm text-gray-500">
          <span>Step {confidenceState.currentStep + 1} of {affirmations.length}</span>
          <span>•</span>
          <span>{confidenceState.completedAffirmations} completed</span>
        </div>
      </div>

      {/* Progress Circle */}
      {renderProgressCircle()}

      {/* Current Affirmation */}
      <div className="mb-6">
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-6 rounded-xl border border-purple-100">
          <p className="text-lg font-medium text-gray-800 mb-4 leading-relaxed">
            {currentStep.text}
          </p>

          <div className="text-sm text-purple-700 bg-white bg-opacity-70 p-3 rounded-lg">
            <span className="font-semibold">Instructions: </span>
            {getStepInstructions(currentStep.action)}
          </div>
        </div>
      </div>

      {/* Step Progress */}
      <div className="mb-6">
        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
          <div
            className="bg-gradient-to-r from-purple-500 to-pink-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${confidenceState.stepProgress * 100}%` }}
          />
        </div>
        <div className="text-xs text-gray-500">
          Step Progress: {Math.round(confidenceState.stepProgress * 100)}%
        </div>
      </div>

      {/* Overall Progress */}
      <div className="mb-6">
        <div className="w-full bg-gray-200 rounded-full h-1 mb-2">
          <div
            className="bg-gradient-to-r from-purple-400 to-pink-500 h-1 rounded-full transition-all duration-300"
            style={{ width: `${confidenceState.totalProgress * 100}%` }}
          />
        </div>
        <div className="text-xs text-gray-500">
          Overall Progress: {Math.round(confidenceState.totalProgress * 100)}%
        </div>
      </div>

      {/* Controls */}
      <div className="flex justify-center space-x-4">
        {!confidenceState.isActive ? (
          <>
            <button
              onClick={onSkip}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm font-medium transition-colors"
            >
              Skip Exercise
            </button>
            <button
              onClick={handleStart}
              className="px-6 py-2 bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-lg font-medium text-sm hover:from-purple-600 hover:to-pink-700 transition-all transform hover:scale-105"
            >
              Begin Affirmations
            </button>
          </>
        ) : (
          <>
            <button
              onClick={handleSkipStep}
              className="px-4 py-2 text-purple-600 hover:text-purple-800 text-sm font-medium transition-colors"
            >
              Next Step
            </button>
            <button
              onClick={handleStop}
              className="px-6 py-2 bg-gradient-to-r from-gray-500 to-gray-600 text-white rounded-lg font-medium text-sm hover:from-gray-600 hover:to-gray-700 transition-all transform hover:scale-105"
            >
              Complete
            </button>
          </>
        )}
      </div>

      {/* Affirmation list preview */}
      <div className="mt-8 bg-gray-50 p-4 rounded-lg">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">Today's Affirmations:</h4>
        <div className="space-y-2">
          {affirmations.map((affirmation, index) => {
            const isCompleted = index < confidenceState.completedAffirmations;
            const isCurrent = index === confidenceState.currentStep;

            return (
              <div
                key={affirmation.id}
                className={`flex items-center space-x-3 p-2 rounded text-sm ${
                  isCurrent
                    ? 'bg-purple-100 text-purple-800 border border-purple-200'
                    : isCompleted
                    ? 'bg-green-100 text-green-800'
                    : 'text-gray-600'
                }`}
              >
                <span className="text-lg">
                  {isCompleted ? '✅' : isCurrent ? '🔄' : affirmation.icon}
                </span>
                <span className={`flex-1 text-left ${isCurrent ? 'font-medium' : ''}`}>
                  {affirmation.text.split('.')[0]}...
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ConfidenceBuilder;