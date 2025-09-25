/**
 * CoachingOverlay Component
 *
 * Non-intrusive overlay system that provides real-time coaching interventions
 * with smooth animations and professional UI design.
 */

import React, { useState, useEffect, useRef } from 'react';
import { CEFRLevel } from '../../lib/cefrEngine';
import { CoachingType } from '../../machines/enhancedSpeakingFlowMachine';
import { CoachingMessage, CoachingContentManager } from './CoachingContent';
import { BreathingGuide } from './BreathingGuide';
import { RhythmIndicator } from './RhythmIndicator';
import { ConfidenceBuilder } from './ConfidenceBuilder';

export interface CoachingOverlayProps {
  isVisible: boolean;
  type: CoachingType;
  level: CEFRLevel;
  priority: 'low' | 'medium' | 'high' | 'critical';
  message?: string;
  suggestions?: string[];
  onComplete: () => void;
  onSkip: () => void;
  onDismiss: () => void;
  sessionProgress?: number; // 0.0 to 1.0
  animationDuration?: number; // in ms
}

interface OverlayState {
  isAnimating: boolean;
  showVisualGuide: boolean;
  currentStep: 'message' | 'visual' | 'completion';
}

export const CoachingOverlay: React.FC<CoachingOverlayProps> = ({
  isVisible,
  type,
  level,
  priority,
  message: customMessage,
  suggestions: customSuggestions,
  onComplete,
  onSkip,
  onDismiss,
  sessionProgress = 0,
  animationDuration = 300
}) => {
  const [overlayState, setOverlayState] = useState<OverlayState>({
    isAnimating: false,
    showVisualGuide: false,
    currentStep: 'message'
  });

  const [coachingContent, setCoachingContent] = useState<CoachingMessage | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const autoCloseTimer = useRef<NodeJS.Timeout>();

  // Load appropriate coaching content
  useEffect(() => {
    if (isVisible) {
      const content = CoachingContentManager.getProgressiveCoaching(level, type, sessionProgress);
      setCoachingContent(content);
      setOverlayState(prev => ({ ...prev, isAnimating: true, currentStep: 'message' }));

      // Auto-close timer for non-critical interventions
      if (priority !== 'critical') {
        autoCloseTimer.current = setTimeout(() => {
          handleSkip();
        }, content.duration * 1000);
      }
    } else {
      setOverlayState(prev => ({ ...prev, isAnimating: false }));
      if (autoCloseTimer.current) {
        clearTimeout(autoCloseTimer.current);
      }
    }

    return () => {
      if (autoCloseTimer.current) {
        clearTimeout(autoCloseTimer.current);
      }
    };
  }, [isVisible, type, level, priority, sessionProgress]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isVisible) return;

      switch (event.key) {
        case 'Enter':
          handleComplete();
          break;
        case 'Escape':
          handleDismiss();
          break;
        case ' ':
          event.preventDefault();
          handleSkip();
          break;
        case 'Tab':
          // Allow tab navigation within overlay
          break;
        default:
          break;
      }
    };

    if (isVisible) {
      document.addEventListener('keydown', handleKeyDown);
      // Focus management for accessibility
      if (overlayRef.current) {
        overlayRef.current.focus();
      }
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isVisible]);

  const handleComplete = () => {
    if (coachingContent?.visualCue && overlayState.currentStep === 'message') {
      setOverlayState(prev => ({ ...prev, showVisualGuide: true, currentStep: 'visual' }));
    } else {
      cleanupAndClose(onComplete);
    }
  };

  const handleSkip = () => {
    cleanupAndClose(onSkip);
  };

  const handleDismiss = () => {
    cleanupAndClose(onDismiss);
  };

  const cleanupAndClose = (callback: () => void) => {
    if (autoCloseTimer.current) {
      clearTimeout(autoCloseTimer.current);
    }
    setOverlayState(prev => ({ ...prev, isAnimating: false }));
    setTimeout(callback, animationDuration);
  };

  const getOverlayStyles = () => {
    const baseStyles = "fixed inset-0 z-50 flex items-center justify-center transition-all duration-300";
    const backgroundStyles = priority === 'critical'
      ? "bg-red-900 bg-opacity-40"
      : "bg-black bg-opacity-30";
    const animationStyles = isVisible && overlayState.isAnimating
      ? "opacity-100 backdrop-blur-sm"
      : "opacity-0 pointer-events-none";

    return `${baseStyles} ${backgroundStyles} ${animationStyles}`;
  };

  const getCardStyles = () => {
    const baseStyles = "bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 transform transition-all duration-300";
    const priorityStyles = {
      low: "border-l-4 border-blue-400",
      medium: "border-l-4 border-yellow-400",
      high: "border-l-4 border-orange-400",
      critical: "border-l-4 border-red-400"
    };
    const animationStyles = isVisible && overlayState.isAnimating
      ? "scale-100 translate-y-0"
      : "scale-95 translate-y-8";

    return `${baseStyles} ${priorityStyles[priority]} ${animationStyles}`;
  };

  const getIcon = () => {
    const iconMap = {
      pause_reduction: { icon: '⏸️', color: 'text-blue-600' },
      speed_training: { icon: '⚡', color: 'text-yellow-600' },
      rhythm_practice: { icon: '🎵', color: 'text-purple-600' },
      disfluency_awareness: { icon: '💭', color: 'text-green-600' },
      general: { icon: '💡', color: 'text-indigo-600' }
    };

    return iconMap[type] || iconMap.general;
  };

  const renderVisualGuide = () => {
    if (!coachingContent?.visualCue || !overlayState.showVisualGuide) return null;

    const commonProps = {
      onComplete: () => setOverlayState(prev => ({ ...prev, currentStep: 'completion' })),
      onSkip: handleSkip
    };

    switch (coachingContent.visualCue) {
      case 'breathing':
        return <BreathingGuide level={level} context="calm" {...commonProps} />;
      case 'rhythm':
        return <RhythmIndicator level={level} context="natural" {...commonProps} />;
      case 'speed':
        return <RhythmIndicator level={level} context="confident" {...commonProps} />;
      case 'confidence':
        return <ConfidenceBuilder level={level} {...commonProps} />;
      default:
        return null;
    }
  };

  if (!isVisible && !overlayState.isAnimating) return null;
  if (!coachingContent) return null;

  const { icon, color } = getIcon();
  const displayMessage = customMessage || coachingContent.message;
  const displaySuggestions = customSuggestions || coachingContent.suggestions;

  return (
    <div
      className={getOverlayStyles()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coaching-title"
      aria-describedby="coaching-message"
    >
      <div
        ref={overlayRef}
        className={getCardStyles()}
        tabIndex={-1}
        onFocus={() => {}}
      >
        {overlayState.showVisualGuide ? (
          <div className="p-6">
            {renderVisualGuide()}
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="text-center p-6 pb-4">
              <div className={`text-5xl mb-3 ${color}`} aria-hidden="true">
                {icon}
              </div>
              <h3
                id="coaching-title"
                className="text-xl font-bold text-gray-800 mb-2"
              >
                {coachingContent.title}
              </h3>
              <div className="flex items-center justify-center space-x-2 text-sm">
                <span className="text-gray-500">CEFR {level}</span>
                <span className="text-gray-300">•</span>
                <span className={`font-medium ${
                  priority === 'critical' ? 'text-red-600' :
                  priority === 'high' ? 'text-orange-600' :
                  priority === 'medium' ? 'text-yellow-600' :
                  'text-blue-600'
                }`}>
                  {priority.charAt(0).toUpperCase() + priority.slice(1)} Priority
                </span>
              </div>
            </div>

            {/* Content */}
            <div className="px-6 pb-2">
              <p
                id="coaching-message"
                className="text-gray-700 mb-4 leading-relaxed"
              >
                {displayMessage}
              </p>

              {displaySuggestions.length > 0 && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg mb-4">
                  <h4 className="font-semibold text-sm text-blue-800 mb-2 flex items-center">
                    <span className="mr-2">💡</span>
                    Quick Tips:
                  </h4>
                  <ul className="text-sm text-blue-700 space-y-2">
                    {displaySuggestions.map((suggestion, index) => (
                      <li key={index} className="flex items-start">
                        <span className="text-blue-500 mr-2 flex-shrink-0 mt-0.5">•</span>
                        <span>{suggestion}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between p-6 pt-2 border-t border-gray-100">
              <button
                onClick={handleDismiss}
                className="text-gray-500 hover:text-gray-700 text-sm font-medium transition-colors"
                aria-label="Dismiss coaching tip"
              >
                Not now
              </button>

              <div className="flex space-x-2">
                <button
                  onClick={handleSkip}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm font-medium transition-colors"
                  aria-label="Skip coaching tip"
                >
                  Skip
                </button>
                <button
                  onClick={handleComplete}
                  className={`px-6 py-2 rounded-lg text-white font-medium text-sm transition-all transform hover:scale-105 focus:ring-2 focus:ring-opacity-50 ${
                    coachingContent.visualCue
                      ? 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 focus:ring-blue-500'
                      : 'bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 focus:ring-green-500'
                  }`}
                  aria-label={coachingContent.visualCue ? "Try coaching exercise" : "Got it"}
                >
                  {coachingContent.visualCue ? '✨ Try It' : '✓ Got it'}
                </button>
              </div>
            </div>

            {/* Progress indicator for visual guides */}
            {coachingContent.visualCue && (
              <div className="px-6 pb-4">
                <div className="w-full bg-gray-200 rounded-full h-1">
                  <div
                    className="bg-gradient-to-r from-blue-500 to-indigo-600 h-1 rounded-full transition-all duration-300"
                    style={{ width: overlayState.currentStep === 'message' ? '33%' : '66%' }}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2 text-center">
                  {overlayState.currentStep === 'message'
                    ? 'Click "Try It" for a quick exercise'
                    : 'Complete the exercise to continue'
                  }
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Keyboard shortcuts hint */}
      <div className="absolute bottom-4 left-4 bg-black bg-opacity-70 text-white text-xs px-3 py-2 rounded-lg">
        <div className="flex items-center space-x-4">
          <span><kbd className="bg-gray-700 px-1 rounded">Enter</kbd> Accept</span>
          <span><kbd className="bg-gray-700 px-1 rounded">Space</kbd> Skip</span>
          <span><kbd className="bg-gray-700 px-1 rounded">Esc</kbd> Dismiss</span>
        </div>
      </div>
    </div>
  );
};

export default CoachingOverlay;