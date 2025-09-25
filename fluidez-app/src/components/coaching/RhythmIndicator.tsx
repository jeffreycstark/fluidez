/**
 * RhythmIndicator Component
 *
 * Visual rhythm guide for speech timing and pacing practice.
 * Helps users develop natural speaking rhythm and stress patterns.
 */

import React, { useState, useEffect, useRef } from 'react';
import { CEFRLevel } from '../../lib/cefrEngine';
import { RhythmGuide, CoachingContentManager } from './CoachingContent';

export interface RhythmIndicatorProps {
  level: CEFRLevel;
  context: 'basic' | 'natural' | 'confident' | 'fluent';
  onComplete: () => void;
  onSkip: () => void;
  autoStart?: boolean;
}

interface RhythmState {
  isActive: boolean;
  currentBeat: number;
  currentPattern: number;
  totalProgress: number;
  elapsedTime: number;
}

export const RhythmIndicator: React.FC<RhythmIndicatorProps> = ({
  level,
  context,
  onComplete,
  onSkip,
  autoStart = true
}) => {
  const [rhythmGuide, setRhythmGuide] = useState<RhythmGuide | null>(null);
  const [rhythmState, setRhythmState] = useState<RhythmState>({
    isActive: false,
    currentBeat: 0,
    currentPattern: 0,
    totalProgress: 0,
    elapsedTime: 0
  });

  const animationRef = useRef<number>();
  const startTime = useRef<number>(0);
  const audioContext = useRef<AudioContext | null>(null);

  useEffect(() => {
    const selectedGuide = CoachingContentManager.getRhythmGuide(level, context);
    setRhythmGuide(selectedGuide);

    if (autoStart) {
      handleStart();
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (audioContext.current) {
        audioContext.current.close();
      }
    };
  }, [level, context, autoStart]);

  const createAudioContext = async () => {
    try {
      audioContext.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      return audioContext.current;
    } catch (error) {
      console.warn('Audio context not available:', error);
      return null;
    }
  };

  const playMetronomeSound = async (isStress: boolean) => {
    if (!audioContext.current) {
      const ctx = await createAudioContext();
      if (!ctx) return;
    }

    const ctx = audioContext.current!;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    // Different frequencies for stress/unstress
    oscillator.frequency.value = isStress ? 800 : 400;
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(isStress ? 0.3 : 0.15, ctx.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.1);
  };

  const handleStart = () => {
    setRhythmState(prev => ({
      ...prev,
      isActive: true,
      currentBeat: 0,
      currentPattern: 0,
      totalProgress: 0,
      elapsedTime: 0
    }));
    startTime.current = Date.now();
    animate();
  };

  const handleStop = () => {
    setRhythmState(prev => ({ ...prev, isActive: false }));
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
  };

  const animate = () => {
    if (!rhythmGuide || !rhythmState.isActive) return;

    const now = Date.now();
    const elapsedTime = (now - startTime.current) / 1000;
    const beatDuration = 60 / rhythmGuide.tempo; // seconds per beat
    const totalBeats = Math.floor(rhythmGuide.duration / beatDuration);
    const currentBeat = Math.floor(elapsedTime / beatDuration);

    if (elapsedTime >= rhythmGuide.duration) {
      handleComplete();
      return;
    }

    // Play metronome sound on beat changes
    if (currentBeat !== rhythmState.currentBeat && currentBeat < totalBeats) {
      const patternIndex = currentBeat % rhythmGuide.pattern.length;
      const isStress = rhythmGuide.pattern[patternIndex] === 'stress';
      playMetronomeSound(isStress);
    }

    setRhythmState(prev => ({
      ...prev,
      currentBeat,
      currentPattern: currentBeat % rhythmGuide.pattern.length,
      totalProgress: elapsedTime / rhythmGuide.duration,
      elapsedTime
    }));

    animationRef.current = requestAnimationFrame(animate);
  };

  const handleComplete = () => {
    handleStop();
    onComplete();
  };

  const renderVisualGuide = () => {
    if (!rhythmGuide) return null;

    const { currentPattern, currentBeat, elapsedTime } = rhythmState;
    const beatDuration = 60 / rhythmGuide.tempo;
    const beatProgress = (elapsedTime % beatDuration) / beatDuration;

    switch (rhythmGuide.visualType) {
      case 'metronome':
        return (
          <div className="flex flex-col items-center justify-center h-64 w-64 mx-auto relative">
            {/* Metronome pendulum */}
            <div className="relative w-4 h-48 bg-gray-300 rounded-full mb-4">
              <div
                className="absolute top-0 left-1/2 origin-bottom transform -translate-x-1/2 transition-transform duration-75"
                style={{
                  transform: `translateX(-50%) rotate(${Math.sin(beatProgress * Math.PI * 2) * 30}deg)`,
                  transformOrigin: 'bottom center'
                }}
              >
                <div className="w-1 h-32 bg-gradient-to-t from-blue-600 to-blue-400 rounded-full" />
                <div className="w-6 h-6 bg-blue-600 rounded-full -mt-1 -ml-2.5" />
              </div>
            </div>

            {/* Tempo display */}
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-800 mb-2">
                {rhythmGuide.tempo} BPM
              </div>
              <div className="text-sm text-gray-600">
                Beat {currentBeat + 1}
              </div>
            </div>

            {/* Pattern visualization */}
            <div className="absolute -bottom-8 flex space-x-2">
              {rhythmGuide.pattern.map((stress, index) => {
                const isActive = index === currentPattern;
                const isStress = stress === 'stress';
                return (
                  <div
                    key={index}
                    className={`w-6 h-6 rounded-full border-2 transition-all duration-150 ${
                      isActive
                        ? isStress
                          ? 'bg-red-500 border-red-600 scale-125'
                          : 'bg-blue-500 border-blue-600 scale-110'
                        : isStress
                        ? 'bg-red-100 border-red-300'
                        : 'bg-blue-100 border-blue-300'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        );

      case 'wave':
        return (
          <div className="h-64 w-full max-w-lg mx-auto flex items-center justify-center relative">
            <svg width="400" height="200" className="absolute">
              {/* Generate wave based on rhythm pattern */}
              {Array.from({ length: 20 }).map((_, index) => {
                const patternIndex = index % rhythmGuide.pattern.length;
                const isStress = rhythmGuide.pattern[patternIndex] === 'stress';
                const x = (index / 19) * 380 + 10;
                const baseY = 100;
                const amplitude = isStress ? 60 : 30;
                const y = baseY - amplitude;

                const isActive = Math.floor(currentBeat / rhythmGuide.pattern.length) === Math.floor(index / rhythmGuide.pattern.length) &&
                               (currentBeat % rhythmGuide.pattern.length) === patternIndex;

                return (
                  <circle
                    key={index}
                    cx={x}
                    cy={y}
                    r={isActive ? 8 : 4}
                    fill={isActive
                      ? isStress ? '#ef4444' : '#3b82f6'
                      : isStress ? '#fecaca' : '#dbeafe'
                    }
                    className="transition-all duration-150"
                  />
                );
              })}

              {/* Current position indicator */}
              <line
                x1={10 + (beatProgress * 380)}
                y1={40}
                x2={10 + (beatProgress * 380)}
                y2={160}
                stroke="#8b5cf6"
                strokeWidth="3"
                strokeDasharray="5,5"
                className="transition-all duration-75"
              />
            </svg>

            {/* Pattern legend */}
            <div className="absolute -bottom-12 flex justify-center space-x-4 text-sm">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-red-400 rounded-full" />
                <span>Stressed</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-blue-400 rounded-full" />
                <span>Unstressed</span>
              </div>
            </div>
          </div>
        );

      case 'pulse':
        return (
          <div className="flex items-center justify-center h-64 w-full max-w-sm mx-auto">
            <div className="grid grid-cols-4 gap-4">
              {rhythmGuide.pattern.map((stress, index) => {
                const isActive = index === currentPattern;
                const isStress = stress === 'stress';
                const pulseScale = isActive ? (1 + beatProgress * 0.5) : 1;

                return (
                  <div
                    key={index}
                    className={`w-16 h-16 rounded-full flex items-center justify-center text-white font-bold transition-all duration-150 ${
                      isStress ? 'bg-gradient-to-br from-red-400 to-red-600' : 'bg-gradient-to-br from-blue-400 to-blue-600'
                    }`}
                    style={{
                      transform: `scale(${pulseScale})`,
                      opacity: isActive ? 1 : 0.5
                    }}
                  >
                    {isStress ? 'STRONG' : 'weak'}
                  </div>
                );
              })}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (!rhythmGuide) return null;

  return (
    <div className="text-center">
      {/* Header */}
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-800 mb-2">{rhythmGuide.name}</h3>
        <p className="text-gray-600 text-sm mb-4">{rhythmGuide.description}</p>
        <div className="flex justify-center items-center space-x-4 text-sm text-gray-500">
          <span>{rhythmGuide.tempo} BPM</span>
          <span>•</span>
          <span>{Math.round(rhythmState.elapsedTime)}s / {rhythmGuide.duration}s</span>
        </div>
      </div>

      {/* Visual Guide */}
      <div className="mb-6">
        {renderVisualGuide()}
      </div>

      {/* Instructions */}
      <div className="mb-6 bg-gradient-to-r from-purple-50 to-indigo-50 p-4 rounded-lg">
        <h4 className="font-semibold text-sm text-purple-800 mb-2">Practice Instructions:</h4>
        <div className="text-sm text-purple-700 space-y-1">
          <p>• Follow the rhythm with your speech</p>
          <p>• Emphasize words on <span className="font-bold text-red-600">STRONG</span> beats</p>
          <p>• Reduce emphasis on <span className="text-blue-600">weak</span> beats</p>
          <p>• Try counting or saying simple phrases along</p>
        </div>
      </div>

      {/* Overall Progress */}
      <div className="mb-6">
        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
          <div
            className="bg-gradient-to-r from-purple-500 to-indigo-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${rhythmState.totalProgress * 100}%` }}
          />
        </div>
        <div className="text-xs text-gray-500">
          Progress: {Math.round(rhythmState.totalProgress * 100)}%
        </div>
      </div>

      {/* Controls */}
      <div className="flex justify-center space-x-4">
        {!rhythmState.isActive ? (
          <>
            <button
              onClick={onSkip}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm font-medium transition-colors"
            >
              Skip Exercise
            </button>
            <button
              onClick={handleStart}
              className="px-6 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-lg font-medium text-sm hover:from-purple-600 hover:to-indigo-700 transition-all transform hover:scale-105"
            >
              Start Rhythm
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

      {/* Pattern display */}
      <div className="mt-6 bg-gray-50 p-3 rounded-lg">
        <h4 className="text-sm font-semibold text-gray-700 mb-2">Rhythm Pattern:</h4>
        <div className="flex justify-center items-center space-x-1 text-xs">
          {rhythmGuide.pattern.map((stress, index) => (
            <span
              key={index}
              className={`px-2 py-1 rounded ${
                stress === 'stress'
                  ? 'bg-red-100 text-red-800 font-bold'
                  : 'bg-blue-100 text-blue-800'
              }`}
            >
              {stress === 'stress' ? 'STRONG' : 'weak'}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default RhythmIndicator;