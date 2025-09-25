/**
 * FluencyMetricsDisplay Component
 *
 * Real-time fluency metrics display with CEFR-aligned targets and progress indicators.
 * Shows live feedback during speaking practice with beautiful visualizations.
 */

import React, { useState, useEffect } from 'react';
import { CEFRLevel } from '../../lib/cefrEngine';
import { RealTimeFluencyState, FluencyMetrics, CEFR_FLUENCY_BENCHMARKS } from '../../lib/fluencyAnalysis';

export interface FluencyMetricsDisplayProps {
  level: CEFRLevel;
  currentMetrics?: RealTimeFluencyState;
  targetMetrics?: Partial<FluencyMetrics>;
  isRecording: boolean;
  sessionDuration?: number;
  onMetricClick?: (metric: string) => void;
  showTargets?: boolean;
  compact?: boolean;
}

interface MetricConfig {
  key: string;
  label: string;
  icon: string;
  unit: string;
  formatValue: (value: number) => string;
  getColor: (value: number, target: number, isGood: boolean) => string;
  getProgress: (value: number, target: number) => number;
  isHigherBetter: boolean;
}

export const FluencyMetricsDisplay: React.FC<FluencyMetricsDisplayProps> = ({
  level,
  currentMetrics,
  targetMetrics,
  isRecording,
  sessionDuration = 0,
  onMetricClick,
  showTargets = true,
  compact = false
}) => {
  const [animatedValues, setAnimatedValues] = useState<Record<string, number>>({});
  const benchmarks = CEFR_FLUENCY_BENCHMARKS[level];

  // Animate metric value changes
  useEffect(() => {
    if (!currentMetrics) return;

    const targets = {
      wpm: currentMetrics.current_wpm,
      pauseRatio: currentMetrics.running_pause_ratio,
      rhythmConsistency: currentMetrics.rhythm_consistency
    };

    Object.entries(targets).forEach(([key, targetValue]) => {
      const currentValue = animatedValues[key] || 0;
      if (Math.abs(currentValue - targetValue) > 0.1) {
        // Animate to new value
        const duration = 1000;
        const steps = 30;
        const increment = (targetValue - currentValue) / steps;
        let step = 0;

        const animate = () => {
          if (step < steps) {
            setAnimatedValues(prev => ({
              ...prev,
              [key]: currentValue + (increment * step)
            }));
            step++;
            setTimeout(animate, duration / steps);
          } else {
            setAnimatedValues(prev => ({
              ...prev,
              [key]: targetValue
            }));
          }
        };

        animate();
      }
    });
  }, [currentMetrics, animatedValues]);

  const getMetricConfigs = (): MetricConfig[] => [
    {
      key: 'wpm',
      label: 'Speaking Speed',
      icon: '⚡',
      unit: 'WPM',
      formatValue: (value) => Math.round(value).toString(),
      getColor: (value, target, isGood) => {
        if (value < target * 0.7) return 'text-red-500';
        if (value > target * 1.3) return 'text-orange-500';
        return isGood ? 'text-green-500' : 'text-blue-500';
      },
      getProgress: (value, target) => Math.min(1, value / target),
      isHigherBetter: true
    },
    {
      key: 'pauseRatio',
      label: 'Pause Ratio',
      icon: '⏸️',
      unit: '%',
      formatValue: (value) => Math.round(value * 100).toString(),
      getColor: (value, target, isGood) => {
        if (value > target * 1.5) return 'text-red-500';
        if (value > target) return 'text-orange-500';
        return isGood ? 'text-green-500' : 'text-blue-500';
      },
      getProgress: (value, target) => Math.max(0, 1 - (value / target)),
      isHigherBetter: false
    },
    {
      key: 'rhythmConsistency',
      label: 'Rhythm Flow',
      icon: '🎵',
      unit: '',
      formatValue: (value) => Math.round(value * 100).toString(),
      getColor: (value, target, isGood) => {
        if (value < target * 0.6) return 'text-red-500';
        if (value < target * 0.8) return 'text-orange-500';
        return isGood ? 'text-green-500' : 'text-blue-500';
      },
      getProgress: (value, target) => Math.min(1, value / target),
      isHigherBetter: true
    }
  ];

  const getCurrentValue = (key: string): number => {
    if (!currentMetrics) return 0;

    switch (key) {
      case 'wpm':
        return animatedValues.wpm || currentMetrics.current_wpm;
      case 'pauseRatio':
        return animatedValues.pauseRatio || currentMetrics.running_pause_ratio;
      case 'rhythmConsistency':
        return animatedValues.rhythmConsistency || currentMetrics.rhythm_consistency;
      default:
        return 0;
    }
  };

  const getTargetValue = (key: string): number => {
    switch (key) {
      case 'wpm':
        return benchmarks.wpm_range[0]; // Minimum target
      case 'pauseRatio':
        return benchmarks.pause_ratio_max;
      case 'rhythmConsistency':
        return benchmarks.rhythm_consistency;
      default:
        return 1;
    }
  };

  const isMetricGood = (key: string, value: number, target: number): boolean => {
    switch (key) {
      case 'wpm':
        return value >= target && value <= benchmarks.wpm_range[1];
      case 'pauseRatio':
        return value <= target;
      case 'rhythmConsistency':
        return value >= target;
      default:
        return true;
    }
  };

  const renderMetricCard = (config: MetricConfig) => {
    const currentValue = getCurrentValue(config.key);
    const targetValue = getTargetValue(config.key);
    const progress = config.getProgress(currentValue, targetValue);
    const isGood = isMetricGood(config.key, currentValue, targetValue);
    const color = config.getColor(currentValue, targetValue, isGood);

    const cardClass = compact
      ? "bg-white rounded-lg p-3 shadow-sm border border-gray-200"
      : "bg-white rounded-xl p-4 shadow-lg border border-gray-200 hover:shadow-xl transition-shadow";

    return (
      <div
        key={config.key}
        className={`${cardClass} ${onMetricClick ? 'cursor-pointer' : ''}`}
        onClick={() => onMetricClick?.(config.key)}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <span className="text-2xl" role="img" aria-label={config.label}>
              {config.icon}
            </span>
            <span className={`font-medium ${compact ? 'text-sm' : 'text-base'} text-gray-700`}>
              {config.label}
            </span>
          </div>
          {isRecording && (
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          )}
        </div>

        {/* Current Value */}
        <div className="mb-3">
          <div className={`${compact ? 'text-2xl' : 'text-3xl'} font-bold ${color}`}>
            {config.formatValue(currentValue)}
            <span className={`${compact ? 'text-xs' : 'text-sm'} font-normal text-gray-500 ml-1`}>
              {config.unit}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-2">
          <div className={`w-full bg-gray-200 rounded-full ${compact ? 'h-2' : 'h-3'}`}>
            <div
              className={`${compact ? 'h-2' : 'h-3'} rounded-full transition-all duration-500 ${
                isGood ? 'bg-green-400' : 'bg-blue-400'
              }`}
              style={{ width: `${Math.min(100, progress * 100)}%` }}
            />
          </div>
        </div>

        {/* Target Info */}
        {showTargets && (
          <div className="flex justify-between text-xs text-gray-500">
            <span>Target: {config.formatValue(targetValue)}{config.unit}</span>
            <span className={isGood ? 'text-green-600' : 'text-orange-600'}>
              {isGood ? '✓ Good' : '⚠ Improve'}
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderCompactVersion = () => (
    <div className="bg-white rounded-lg p-4 shadow-lg border border-gray-200">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-gray-800">Live Metrics</h3>
        <div className="text-sm text-gray-500">CEFR {level}</div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {getMetricConfigs().map(renderMetricCard)}
      </div>

      {/* Overall Status */}
      <div className="mt-4 pt-3 border-t border-gray-100">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">Overall</span>
          <div className="flex items-center space-x-2">
            {getMetricConfigs().every(config => {
              const value = getCurrentValue(config.key);
              const target = getTargetValue(config.key);
              return isMetricGood(config.key, value, target);
            }) ? (
              <>
                <span className="text-green-600 text-sm">Excellent!</span>
                <span className="text-green-600">🌟</span>
              </>
            ) : (
              <>
                <span className="text-blue-600 text-sm">Practicing</span>
                <span className="text-blue-600">📈</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderFullVersion = () => (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl p-4 text-white">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xl font-bold">Fluency Metrics</h2>
          <div className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm">
            CEFR {level}
          </div>
        </div>

        <div className="flex items-center space-x-4 text-sm">
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isRecording ? 'bg-red-300 animate-pulse' : 'bg-gray-300'}`} />
            <span>{isRecording ? 'Recording' : 'Ready'}</span>
          </div>
          {sessionDuration > 0 && (
            <>
              <span>•</span>
              <span>{Math.floor(sessionDuration / 60)}:{String(sessionDuration % 60).padStart(2, '0')}</span>
            </>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {getMetricConfigs().map(renderMetricCard)}
      </div>

      {/* Performance Summary */}
      <div className="bg-gray-50 rounded-xl p-4">
        <h3 className="text-lg font-semibold text-gray-800 mb-3">Performance Summary</h3>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-3 rounded-lg">
            <div className="text-sm font-medium text-gray-600 mb-1">Strengths</div>
            <div className="space-y-1">
              {getMetricConfigs()
                .filter(config => {
                  const value = getCurrentValue(config.key);
                  const target = getTargetValue(config.key);
                  return isMetricGood(config.key, value, target);
                })
                .map(config => (
                  <div key={config.key} className="flex items-center space-x-2 text-sm text-green-700">
                    <span>{config.icon}</span>
                    <span>{config.label}</span>
                  </div>
                ))
              }
              {getMetricConfigs().filter(config => {
                const value = getCurrentValue(config.key);
                const target = getTargetValue(config.key);
                return isMetricGood(config.key, value, target);
              }).length === 0 && (
                <div className="text-sm text-gray-500">Keep practicing!</div>
              )}
            </div>
          </div>

          <div className="bg-white p-3 rounded-lg">
            <div className="text-sm font-medium text-gray-600 mb-1">Focus Areas</div>
            <div className="space-y-1">
              {getMetricConfigs()
                .filter(config => {
                  const value = getCurrentValue(config.key);
                  const target = getTargetValue(config.key);
                  return !isMetricGood(config.key, value, target);
                })
                .map(config => (
                  <div key={config.key} className="flex items-center space-x-2 text-sm text-orange-700">
                    <span>{config.icon}</span>
                    <span>{config.label}</span>
                  </div>
                ))
              }
              {getMetricConfigs().filter(config => {
                const value = getCurrentValue(config.key);
                const target = getTargetValue(config.key);
                return !isMetricGood(config.key, value, target);
              }).length === 0 && (
                <div className="text-sm text-green-600 flex items-center space-x-1">
                  <span>🎉</span>
                  <span>All metrics on target!</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Tips */}
      {currentMetrics?.should_intervene && currentMetrics.intervention_reason && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <div className="flex items-start space-x-3">
            <span className="text-2xl">💡</span>
            <div>
              <h4 className="font-semibold text-yellow-800 mb-1">Quick Tip</h4>
              <p className="text-yellow-700 text-sm">{currentMetrics.intervention_reason}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return compact ? renderCompactVersion() : renderFullVersion();
};

export default FluencyMetricsDisplay;