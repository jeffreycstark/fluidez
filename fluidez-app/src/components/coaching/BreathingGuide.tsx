/**
 * BreathingGuide Component
 *
 * Visual breathing exercise guide for calming and flow preparation.
 * Provides animated visual cues with different patterns and styles.
 */

import React, { useState, useEffect, useRef } from 'react';
import { CEFRLevel } from '../../lib/cefrEngine';
import { BreathingExercise, CoachingContentManager } from './CoachingContent';

export interface BreathingGuideProps {
  level: CEFRLevel;
  context: 'calm' | 'prep' | 'flow' | 'confidence';
  onComplete: () => void;
  onSkip: () => void;
  autoStart?: boolean;
}

interface BreathingState {
  phase: 'inhale' | 'hold_in' | 'exhale' | 'hold_out';
  cycleCount: number;
  isActive: boolean;
  progress: number; // 0 to 1 for current phase
  totalProgress: number; // 0 to 1 for entire exercise
}

export const BreathingGuide: React.FC<BreathingGuideProps> = ({
  level,
  context,
  onComplete,
  onSkip,
  autoStart = true
}) => {
  const [exercise, setExercise] = useState<BreathingExercise | null>(null);
  const [breathingState, setBreathingState] = useState<BreathingState>({
    phase: 'inhale',
    cycleCount: 0,
    isActive: false,
    progress: 0,
    totalProgress: 0
  });

  const animationRef = useRef<number>();
  const phaseStartTime = useRef<number>(0);

  useEffect(() => {
    const selectedExercise = CoachingContentManager.getBreathingExercise(context);
    setExercise(selectedExercise);

    if (autoStart) {
      handleStart();
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [context, autoStart]);

  const handleStart = () => {
    setBreathingState(prev => ({
      ...prev,
      isActive: true,
      phase: 'inhale',
      cycleCount: 0,
      progress: 0,
      totalProgress: 0
    }));
    phaseStartTime.current = Date.now();
    animate();
  };

  const handleStop = () => {
    setBreathingState(prev => ({ ...prev, isActive: false }));
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
  };

  const animate = () => {
    if (!exercise || !breathingState.isActive) return;

    const now = Date.now();
    const elapsed = (now - phaseStartTime.current) / 1000;

    const { phase, cycleCount } = breathingState;
    const phaseIndex = ['inhale', 'hold_in', 'exhale', 'hold_out'].indexOf(phase);
    const phaseDuration = exercise.pattern[phaseIndex];

    if (elapsed >= phaseDuration) {
      // Move to next phase
      const nextPhaseIndex = (phaseIndex + 1) % 4;
      const nextPhase = ['inhale', 'hold_in', 'exhale', 'hold_out'][nextPhaseIndex] as typeof phase;

      if (nextPhaseIndex === 0) {
        // Completed a full cycle
        const newCycleCount = cycleCount + 1;
        if (newCycleCount >= exercise.cycles) {
          // Exercise complete
          handleComplete();
          return;
        }
        setBreathingState(prev => ({
          ...prev,
          phase: nextPhase,
          cycleCount: newCycleCount,
          progress: 0,
          totalProgress: newCycleCount / exercise.cycles
        }));
      } else {
        setBreathingState(prev => ({
          ...prev,
          phase: nextPhase,
          progress: 0
        }));
      }

      phaseStartTime.current = now;
    } else {
      // Update progress within current phase
      const phaseProgress = Math.min(1, elapsed / phaseDuration);
      setBreathingState(prev => ({
        ...prev,
        progress: phaseProgress
      }));
    }

    animationRef.current = requestAnimationFrame(animate);
  };

  const handleComplete = () => {
    handleStop();
    onComplete();
  };

  const getPhaseInstructions = () => {
    const instructions = {
      inhale: 'Breathe in slowly...',
      hold_in: 'Hold your breath...',
      exhale: 'Breathe out gently...',
      hold_out: 'Rest and prepare...'
    };
    return instructions[breathingState.phase];
  };

  const getPhaseColor = () => {
    const colors = {
      inhale: 'from-blue-400 to-blue-600',
      hold_in: 'from-purple-400 to-purple-600',
      exhale: 'from-green-400 to-green-600',
      hold_out: 'from-gray-400 to-gray-500'
    };
    return colors[breathingState.phase];
  };

  const renderVisualGuide = () => {
    if (!exercise) return null;

    const { phase, progress } = breathingState;

    switch (exercise.visualType) {
      case 'circle':
        return (
          <div className="flex items-center justify-center h-64 w-64 mx-auto relative">
            {/* Outer ring */}
            <div className="absolute inset-0 rounded-full border-4 border-gray-200" />

            {/* Animated breathing circle */}
            <div
              className={`rounded-full bg-gradient-to-br ${getPhaseColor()} transition-all duration-1000 ease-in-out shadow-lg`}
              style={{
                width: `${120 + (progress * 80)}px`,
                height: `${120 + (progress * 80)}px`,
                opacity: 0.7 + (progress * 0.3)
              }}
            />

            {/* Center icon */}
            <div className="absolute inset-0 flex items-center justify-center text-white text-4xl">
              {phase === 'inhale' ? '↑' : phase === 'exhale' ? '↓' : '•'}
            </div>

            {/* Breathing rhythm indicator */}
            <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2">
              <div className="flex space-x-1">
                {exercise.pattern.map((duration, index) => {
                  const isActive = ['inhale', 'hold_in', 'exhale', 'hold_out'].indexOf(phase) === index;
                  return (
                    <div
                      key={index}
                      className={`w-2 h-6 rounded ${
                        isActive ? `bg-gradient-to-t ${getPhaseColor()}` : 'bg-gray-300'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        );

      case 'bar':
        return (
          <div className="h-64 w-full max-w-xs mx-auto flex flex-col justify-center">
            <div className="bg-gray-200 rounded-full h-8 overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${getPhaseColor()} transition-all duration-300 ease-out`}
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <div className="text-center mt-4">
              <div className={`text-6xl mb-2 ${phase === 'inhale' ? 'animate-bounce' : ''}`}>
                {phase === 'inhale' ? '⬆️' : phase === 'exhale' ? '⬇️' : '⏸️'}
              </div>
              <div className="text-lg font-medium text-gray-700">
                {Math.ceil(exercise.pattern[['inhale', 'hold_in', 'exhale', 'hold_out'].indexOf(phase)] - (progress * exercise.pattern[['inhale', 'hold_in', 'exhale', 'hold_out'].indexOf(phase)]))}s
              </div>
            </div>
          </div>
        );

      case 'wave':
        return (
          <div className="h-64 w-full max-w-md mx-auto flex items-center justify-center relative">
            <svg width="300" height="200" className="absolute">
              {/* Background wave */}
              <path
                d="M0,100 Q75,50 150,100 T300,100"
                stroke="#e5e7eb"
                strokeWidth="4"
                fill="none"
              />

              {/* Animated wave */}
              <path
                d="M0,100 Q75,50 150,100 T300,100"
                stroke="url(#waveGradient)"
                strokeWidth="6"
                fill="none"
                strokeDasharray="600"
                strokeDashoffset={600 - (progress * 600)}
                className="transition-all duration-300"
              />

              <defs>
                <linearGradient id="waveGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
            </svg>

            {/* Floating indicator */}
            <div
              className={`absolute w-8 h-8 rounded-full bg-gradient-to-br ${getPhaseColor()} shadow-lg transition-transform duration-1000`}
              style={{
                transform: `translate(${progress * 260 - 130}px, ${Math.sin(progress * Math.PI * 2) * 30}px)`
              }}
            />
          </div>
        );

      default:
        return null;
    }
  };

  if (!exercise) return null;

  return (
    <div className="text-center">
      {/* Header */}
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-800 mb-2">{exercise.name}</h3>
        <p className="text-gray-600 text-sm mb-4">{exercise.description}</p>
        <div className="flex justify-center items-center space-x-4 text-sm text-gray-500">
          <span>Cycle {breathingState.cycleCount + 1} of {exercise.cycles}</span>
          <span>•</span>
          <span>{getPhaseInstructions()}</span>
        </div>
      </div>

      {/* Visual Guide */}
      <div className="mb-6">
        {renderVisualGuide()}
      </div>

      {/* Overall Progress */}
      <div className="mb-6">
        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
          <div
            className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${breathingState.totalProgress * 100}%` }}
          />
        </div>
        <div className="text-xs text-gray-500">
          Overall Progress: {Math.round(breathingState.totalProgress * 100)}%
        </div>
      </div>

      {/* Controls */}
      <div className="flex justify-center space-x-4">
        {!breathingState.isActive ? (
          <>
            <button
              onClick={onSkip}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm font-medium transition-colors"
            >
              Skip Exercise
            </button>
            <button
              onClick={handleStart}
              className="px-6 py-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg font-medium text-sm hover:from-blue-600 hover:to-purple-700 transition-all transform hover:scale-105"
            >
              Start Breathing
            </button>
          </>
        ) : (
          <button
            onClick={handleStop}
            className="px-6 py-2 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg font-medium text-sm hover:from-red-600 hover:to-red-700 transition-all transform hover:scale-105"
          >
            Stop Exercise
          </button>
        )}
      </div>

      {/* Breathing pattern visualization */}
      <div className="mt-6 bg-gray-50 p-3 rounded-lg">
        <h4 className="text-sm font-semibold text-gray-700 mb-2">Breathing Pattern:</h4>
        <div className="flex justify-center items-center space-x-2 text-xs">
          <span>Inhale {exercise.pattern[0]}s</span>
          <span className="text-gray-400">→</span>
          <span>Hold {exercise.pattern[1]}s</span>
          <span className="text-gray-400">→</span>
          <span>Exhale {exercise.pattern[2]}s</span>
          <span className="text-gray-400">→</span>
          <span>Hold {exercise.pattern[3]}s</span>
        </div>
      </div>
    </div>
  );
};

export default BreathingGuide;