/**
 * Advanced Pause Analysis Engine for Real-time Speaking Assessment
 *
 * Sophisticated audio analysis system for language learning with CEFR-aligned fluency metrics.
 * Provides real-time feedback on speaking fluency beyond simple silence detection.
 */

import type { CEFRLevel } from './cefrEngine';
import { CEFREngine } from './cefrEngine';
import type { NLPMetrics } from './realtimeSubscription';

export type FluencyLevel = 'struggling' | 'developing' | 'emerging' | 'proficient' | 'advanced';
export type DisfluencyType = 'hesitation' | 'repetition' | 'false_start' | 'filled_pause' | 'silent_pause';

// CEFR-aligned fluency benchmarks based on research
export const CEFR_FLUENCY_BENCHMARKS = {
  A1: {
    wpm_range: [40, 80],
    pause_ratio_max: 0.65,
    avg_pause_length: 2.5,
    max_pause_length: 8.0,
    disfluency_threshold: 0.4,
    rhythm_consistency: 0.3
  },
  A2: {
    wpm_range: [60, 100],
    pause_ratio_max: 0.55,
    avg_pause_length: 2.0,
    max_pause_length: 6.0,
    disfluency_threshold: 0.35,
    rhythm_consistency: 0.4
  },
  B1: {
    wpm_range: [80, 130],
    pause_ratio_max: 0.45,
    avg_pause_length: 1.5,
    max_pause_length: 4.0,
    disfluency_threshold: 0.25,
    rhythm_consistency: 0.55
  },
  B2: {
    wpm_range: [100, 150],
    pause_ratio_max: 0.35,
    avg_pause_length: 1.2,
    max_pause_length: 3.0,
    disfluency_threshold: 0.2,
    rhythm_consistency: 0.65
  },
  C1: {
    wpm_range: [120, 170],
    pause_ratio_max: 0.25,
    avg_pause_length: 1.0,
    max_pause_length: 2.5,
    disfluency_threshold: 0.15,
    rhythm_consistency: 0.75
  },
  C2: {
    wpm_range: [140, 200],
    pause_ratio_max: 0.20,
    avg_pause_length: 0.8,
    max_pause_length: 2.0,
    disfluency_threshold: 0.1,
    rhythm_consistency: 0.85
  }
} as const;

export interface PauseEvent {
  startTime: number;
  endTime: number;
  duration: number;
  type: 'silent' | 'filled';
  position: 'initial' | 'medial' | 'final';
  context?: string;
}

export interface SpeechSegment {
  startTime: number;
  endTime: number;
  duration: number;
  wpm?: number;
  intensity: number;
  isStressed: boolean;
}

export interface DisfluencyEvent {
  type: DisfluencyType;
  startTime: number;
  duration: number;
  severity: number; // 0-1 scale
  context?: string;
}

export interface RhythmAnalysis {
  consistency: number; // 0-1, higher = more consistent
  tempo_variations: number[];
  stress_pattern_regularity: number;
  syllable_timing_variance: number;
}

export interface FluencyMetrics {
  // Core metrics
  overall_fluency_score: number; // 0-1 CEFR normalized
  predicted_cefr_level: CEFRLevel;
  confidence: number;

  // Speed metrics
  words_per_minute: number;
  syllables_per_minute: number;
  phonemes_per_minute: number;

  // Pause analysis
  pause_ratio: number;
  pause_count: number;
  avg_pause_length: number;
  max_pause_length: number;
  pause_frequency_per_minute: number;
  pause_events: PauseEvent[];

  // Speech segments
  speech_ratio: number;
  avg_speech_segment_length: number;
  speech_segments: SpeechSegment[];

  // Disfluency detection
  disfluency_rate: number; // per minute
  disfluency_ratio: number; // proportion of speech time
  disfluency_events: DisfluencyEvent[];

  // Rhythm and flow
  rhythm_analysis: RhythmAnalysis;
  flow_score: number; // 0-1, natural flow
  stress_timing: number; // 0-1, stress-timed vs syllable-timed

  // Coaching triggers
  intervention_triggers: InterventionTrigger[];
  fluency_level: FluencyLevel;
  improvement_areas: string[];
}

export interface InterventionTrigger {
  type: 'pause_reduction' | 'speed_training' | 'rhythm_practice' | 'disfluency_awareness';
  priority: number; // 1-10, higher = more urgent
  message: string;
  suggested_exercises: string[];
  trigger_threshold: number;
  current_value: number;
}

export interface RealTimeFluencyState {
  current_wpm: number;
  running_pause_ratio: number;
  recent_disfluencies: DisfluencyEvent[];
  rhythm_consistency: number;
  should_intervene: boolean;
  intervention_reason?: string;
}

/**
 * Advanced Real-time Fluency Analyzer
 */
export class FluencyAnalyzer {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sampleRate: number = 16000;

  // Analysis parameters
  private readonly FRAME_SIZE = 0.025; // 25ms frames
  private readonly HOP_LENGTH = 0.010; // 10ms hop
  private readonly SILENCE_THRESHOLD = 0.01; // RMS threshold for silence
  private readonly SPEECH_THRESHOLD = 0.02; // RMS threshold for speech
  private readonly MIN_PAUSE_DURATION = 0.15; // Minimum pause to count (150ms)
  private readonly MIN_SPEECH_DURATION = 0.1; // Minimum speech segment

  // Real-time tracking
  private analysisBuffer: Float32Array[] = [];
  private timeStamps: number[] = [];
  private isAnalyzing = false;
  private startTime = 0;
  private lastAnalysisTime = 0;

  // State tracking for real-time
  private realtimeState: RealTimeFluencyState = {
    current_wpm: 0,
    running_pause_ratio: 0,
    recent_disfluencies: [],
    rhythm_consistency: 0,
    should_intervene: false
  };

  /**
   * Initialize real-time audio analysis
   */
  async initializeRealTimeAnalysis(
    audioContext: AudioContext,
    analyser: AnalyserNode
  ): Promise<void> {
    this.audioContext = audioContext;
    this.analyser = analyser;
    this.sampleRate = audioContext.sampleRate;
    this.isAnalyzing = true;
    this.startTime = Date.now();

    // Start analysis loop
    this.startRealTimeAnalysis();
  }

  /**
   * Real-time analysis loop with <100ms latency
   */
  private startRealTimeAnalysis(): void {
    if (!this.analyser || !this.isAnalyzing) return;

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const floatArray = new Float32Array(bufferLength);

    const analyze = () => {
      if (!this.isAnalyzing || !this.analyser) return;

      // Get audio data
      this.analyser.getByteTimeDomainData(dataArray);
      this.analyser.getFloatTimeDomainData(floatArray);

      // Convert to RMS and store
      const rms = this.calculateRMS(floatArray);
      const currentTime = (Date.now() - this.startTime) / 1000;

      // Store frame data
      this.analysisBuffer.push(floatArray.slice());
      this.timeStamps.push(currentTime);

      // Maintain sliding window (last 5 seconds for real-time)
      const maxFrames = Math.floor(5 / this.HOP_LENGTH);
      if (this.analysisBuffer.length > maxFrames) {
        this.analysisBuffer.shift();
        this.timeStamps.shift();
      }

      // Update real-time state every 100ms
      if (currentTime - this.lastAnalysisTime >= 0.1) {
        this.updateRealTimeState();
        this.lastAnalysisTime = currentTime;
      }

      // Schedule next analysis
      requestAnimationFrame(analyze);
    };

    analyze();
  }

  /**
   * Update real-time fluency state with intervention detection
   */
  private updateRealTimeState(): void {
    if (this.analysisBuffer.length < 10) return; // Need minimum data

    const recentFrames = this.analysisBuffer.slice(-50); // Last 500ms
    const recentTimes = this.timeStamps.slice(-50);

    // Quick pause ratio calculation
    let silentFrames = 0;
    recentFrames.forEach(frame => {
      const rms = this.calculateRMS(frame);
      if (rms < this.SILENCE_THRESHOLD) silentFrames++;
    });

    const pauseRatio = silentFrames / recentFrames.length;

    // Estimate current WPM (rough approximation)
    const totalTime = recentTimes[recentTimes.length - 1] - recentTimes[0];
    const speechTime = totalTime * (1 - pauseRatio);
    const estimatedWords = speechTime * 2.5; // Rough syllables to words
    const currentWPM = totalTime > 0 ? (estimatedWords / totalTime) * 60 : 0;

    // Update state
    this.realtimeState.current_wpm = currentWPM;
    this.realtimeState.running_pause_ratio = pauseRatio;

    // Check intervention triggers
    this.checkRealTimeInterventions();
  }

  /**
   * Check if real-time intervention is needed
   */
  private checkRealTimeInterventions(): void {
    const { current_wpm, running_pause_ratio } = this.realtimeState;

    // Reset intervention state
    this.realtimeState.should_intervene = false;
    this.realtimeState.intervention_reason = undefined;

    // Extremely slow speaking (emergency intervention)
    if (current_wpm < 40 && running_pause_ratio > 0.7) {
      this.realtimeState.should_intervene = true;
      this.realtimeState.intervention_reason = 'Very slow speaking detected - try to speak more continuously';
    }

    // Very high pause ratio
    else if (running_pause_ratio > 0.6) {
      this.realtimeState.should_intervene = true;
      this.realtimeState.intervention_reason = 'Too many pauses - try to maintain steady flow';
    }

    // Extremely fast (may indicate anxiety/nervousness)
    else if (current_wpm > 200) {
      this.realtimeState.should_intervene = true;
      this.realtimeState.intervention_reason = 'Speaking very quickly - try to slow down for clarity';
    }
  }

  /**
   * Get current real-time state for UI updates
   */
  getRealTimeState(): RealTimeFluencyState {
    return { ...this.realtimeState };
  }

  /**
   * Comprehensive fluency analysis of recorded audio
   */
  async analyzeFluency(
    audioBuffer: AudioBuffer,
    targetLevel?: CEFRLevel,
    transcript?: string
  ): Promise<FluencyMetrics> {
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const duration = audioBuffer.duration;

    // Extract features
    const pauseEvents = this.detectPauses(channelData, sampleRate);
    const speechSegments = this.detectSpeechSegments(channelData, sampleRate);
    const disfluencyEvents = this.detectDisfluencies(channelData, sampleRate, transcript);
    const rhythmAnalysis = this.analyzeRhythm(speechSegments, channelData, sampleRate);

    // Calculate metrics
    const pauseMetrics = this.calculatePauseMetrics(pauseEvents, duration);
    const speedMetrics = this.calculateSpeedMetrics(speechSegments, transcript);
    const disfluencyMetrics = this.calculateDisfluencyMetrics(disfluencyEvents, duration);
    const flowScore = this.calculateFlowScore(rhythmAnalysis, pauseEvents, speechSegments);

    // Overall fluency scoring
    const overallScore = this.calculateOverallFluencyScore({
      pauseMetrics,
      speedMetrics,
      disfluencyMetrics,
      rhythmAnalysis,
      flowScore
    });

    const predictedLevel = CEFREngine.scoreToLevel(overallScore);
    const fluencyLevel = this.determineFluencyLevel(overallScore, predictedLevel);

    // Generate coaching interventions
    const interventionTriggers = this.generateInterventionTriggers(
      { pauseMetrics, speedMetrics, disfluencyMetrics, rhythmAnalysis },
      predictedLevel,
      targetLevel
    );

    return {
      overall_fluency_score: overallScore,
      predicted_cefr_level: predictedLevel,
      confidence: this.calculateConfidence(pauseEvents, speechSegments, disfluencyEvents),

      words_per_minute: speedMetrics.wpm,
      syllables_per_minute: speedMetrics.spm,
      phonemes_per_minute: speedMetrics.ppm,

      pause_ratio: pauseMetrics.ratio,
      pause_count: pauseEvents.length,
      avg_pause_length: pauseMetrics.avgLength,
      max_pause_length: pauseMetrics.maxLength,
      pause_frequency_per_minute: (pauseEvents.length / duration) * 60,
      pause_events: pauseEvents,

      speech_ratio: 1 - pauseMetrics.ratio,
      avg_speech_segment_length: speechSegments.reduce((sum, seg) => sum + seg.duration, 0) / speechSegments.length,
      speech_segments: speechSegments,

      disfluency_rate: disfluencyMetrics.rate,
      disfluency_ratio: disfluencyMetrics.ratio,
      disfluency_events: disfluencyEvents,

      rhythm_analysis: rhythmAnalysis,
      flow_score: flowScore,
      stress_timing: this.calculateStressTiming(speechSegments),

      intervention_triggers: interventionTriggers,
      fluency_level: fluencyLevel,
      improvement_areas: this.identifyImprovementAreas(interventionTriggers)
    };
  }

  /**
   * Advanced pause detection with context analysis
   */
  private detectPauses(audioData: Float32Array, sampleRate: number): PauseEvent[] {
    const frameSize = Math.floor(sampleRate * this.FRAME_SIZE);
    const hopLength = Math.floor(sampleRate * this.HOP_LENGTH);
    const frames = Math.floor((audioData.length - frameSize) / hopLength);

    const energy = new Array(frames);
    const timeStamps = new Array(frames);

    // Calculate energy for each frame
    for (let i = 0; i < frames; i++) {
      const start = i * hopLength;
      const end = start + frameSize;
      let sum = 0;

      for (let j = start; j < end && j < audioData.length; j++) {
        sum += audioData[j] * audioData[j];
      }

      energy[i] = Math.sqrt(sum / frameSize);
      timeStamps[i] = (start / sampleRate);
    }

    // Adaptive thresholding
    const medianEnergy = this.median(energy);
    const adaptiveThreshold = Math.max(this.SILENCE_THRESHOLD, medianEnergy * 0.1);

    // Identify silent regions
    const silentFrames: boolean[] = energy.map(e => e < adaptiveThreshold);

    // Group consecutive silent frames into pause events
    const pauses: PauseEvent[] = [];
    let pauseStart = -1;

    for (let i = 0; i < silentFrames.length; i++) {
      if (silentFrames[i] && pauseStart === -1) {
        pauseStart = i;
      } else if (!silentFrames[i] && pauseStart !== -1) {
        const pauseEnd = i - 1;
        const duration = timeStamps[pauseEnd] - timeStamps[pauseStart];

        if (duration >= this.MIN_PAUSE_DURATION) {
          pauses.push({
            startTime: timeStamps[pauseStart],
            endTime: timeStamps[pauseEnd],
            duration,
            type: 'silent',
            position: this.determinePausePosition(pauseStart, pauseEnd, frames)
          });
        }

        pauseStart = -1;
      }
    }

    return pauses;
  }

  /**
   * Detect speech segments with intensity and stress analysis
   */
  private detectSpeechSegments(audioData: Float32Array, sampleRate: number): SpeechSegment[] {
    const frameSize = Math.floor(sampleRate * this.FRAME_SIZE);
    const hopLength = Math.floor(sampleRate * this.HOP_LENGTH);
    const frames = Math.floor((audioData.length - frameSize) / hopLength);

    const energy = new Array(frames);
    const timeStamps = new Array(frames);

    for (let i = 0; i < frames; i++) {
      const start = i * hopLength;
      const end = start + frameSize;
      let sum = 0;

      for (let j = start; j < end && j < audioData.length; j++) {
        sum += audioData[j] * audioData[j];
      }

      energy[i] = Math.sqrt(sum / frameSize);
      timeStamps[i] = start / sampleRate;
    }

    const speechThreshold = Math.max(this.SPEECH_THRESHOLD, this.median(energy) * 0.3);
    const speechFrames = energy.map(e => e >= speechThreshold);

    // Group consecutive speech frames
    const segments: SpeechSegment[] = [];
    let segmentStart = -1;

    for (let i = 0; i < speechFrames.length; i++) {
      if (speechFrames[i] && segmentStart === -1) {
        segmentStart = i;
      } else if (!speechFrames[i] && segmentStart !== -1) {
        const segmentEnd = i - 1;
        const duration = timeStamps[segmentEnd] - timeStamps[segmentStart];

        if (duration >= this.MIN_SPEECH_DURATION) {
          const segmentEnergy = energy.slice(segmentStart, segmentEnd + 1);
          const avgIntensity = segmentEnergy.reduce((a, b) => a + b, 0) / segmentEnergy.length;
          const isStressed = avgIntensity > this.median(energy) * 1.5;

          segments.push({
            startTime: timeStamps[segmentStart],
            endTime: timeStamps[segmentEnd],
            duration,
            intensity: avgIntensity,
            isStressed
          });
        }

        segmentStart = -1;
      }
    }

    return segments;
  }

  /**
   * Advanced disfluency detection using audio patterns
   */
  private detectDisfluencies(
    audioData: Float32Array,
    sampleRate: number,
    transcript?: string
  ): DisfluencyEvent[] {
    const disfluencies: DisfluencyEvent[] = [];

    // Detect filled pauses (um, uh, er patterns)
    const filledPauses = this.detectFilledPauses(audioData, sampleRate);
    disfluencies.push(...filledPauses);

    // Detect repetitions using audio similarity
    const repetitions = this.detectAudioRepetitions(audioData, sampleRate);
    disfluencies.push(...repetitions);

    // Detect false starts (sudden intensity changes)
    const falseStarts = this.detectFalseStarts(audioData, sampleRate);
    disfluencies.push(...falseStarts);

    // If transcript available, add text-based analysis
    if (transcript) {
      const textDisfluencies = this.detectTextDisfluencies(transcript);
      disfluencies.push(...textDisfluencies);
    }

    return disfluencies.sort((a, b) => a.startTime - b.startTime);
  }

  /**
   * Analyze speech rhythm and timing patterns
   */
  private analyzeRhythm(
    speechSegments: SpeechSegment[],
    audioData: Float32Array,
    sampleRate: number
  ): RhythmAnalysis {
    if (speechSegments.length < 3) {
      return {
        consistency: 0,
        tempo_variations: [],
        stress_pattern_regularity: 0,
        syllable_timing_variance: 0
      };
    }

    // Calculate inter-segment intervals
    const intervals: number[] = [];
    for (let i = 1; i < speechSegments.length; i++) {
      intervals.push(speechSegments[i].startTime - speechSegments[i - 1].endTime);
    }

    // Tempo variations
    const tempoVariations = speechSegments.map(seg => seg.duration > 0 ? 1 / seg.duration : 0);
    const tempoMean = tempoVariations.reduce((a, b) => a + b, 0) / tempoVariations.length;
    const tempoVariance = tempoVariations.reduce((sum, tempo) => sum + Math.pow(tempo - tempoMean, 2), 0) / tempoVariations.length;

    // Rhythm consistency (lower variance = more consistent)
    const consistency = 1 / (1 + Math.sqrt(tempoVariance));

    // Stress pattern regularity
    const stressPattern = speechSegments.map(seg => seg.isStressed);
    const stressRegularity = this.calculatePatternRegularity(stressPattern);

    // Syllable timing variance (approximate)
    const avgSegmentDuration = speechSegments.reduce((sum, seg) => sum + seg.duration, 0) / speechSegments.length;
    const durationVariance = speechSegments.reduce((sum, seg) =>
      sum + Math.pow(seg.duration - avgSegmentDuration, 2), 0) / speechSegments.length;

    return {
      consistency,
      tempo_variations: tempoVariations,
      stress_pattern_regularity: stressRegularity,
      syllable_timing_variance: Math.sqrt(durationVariance)
    };
  }

  /**
   * Generate CEFR-aligned intervention triggers
   */
  private generateInterventionTriggers(
    metrics: any,
    currentLevel: CEFRLevel,
    targetLevel?: CEFRLevel
  ): InterventionTrigger[] {
    const triggers: InterventionTrigger[] = [];
    const target = targetLevel || CEFREngine.getNextLevel(currentLevel);
    const benchmarks = CEFR_FLUENCY_BENCHMARKS[target];

    // Pause reduction trigger
    if (metrics.pauseMetrics.ratio > benchmarks.pause_ratio_max) {
      triggers.push({
        type: 'pause_reduction',
        priority: 8,
        message: `Your pause ratio (${(metrics.pauseMetrics.ratio * 100).toFixed(1)}%) is above the ${target} target (${(benchmarks.pause_ratio_max * 100).toFixed(1)}%)`,
        suggested_exercises: [
          'Practice reading aloud with minimal pauses',
          'Record yourself and identify unnecessary pauses',
          'Use breathing exercises to manage speech flow'
        ],
        trigger_threshold: benchmarks.pause_ratio_max,
        current_value: metrics.pauseMetrics.ratio
      });
    }

    // Speed training trigger
    if (metrics.speedMetrics.wpm < benchmarks.wpm_range[0]) {
      triggers.push({
        type: 'speed_training',
        priority: 7,
        message: `Speaking rate (${metrics.speedMetrics.wpm.toFixed(0)} WPM) is below ${target} minimum (${benchmarks.wpm_range[0]} WPM)`,
        suggested_exercises: [
          'Practice tongue twisters for articulation',
          'Read familiar texts at increasing speeds',
          'Focus on smooth word transitions'
        ],
        trigger_threshold: benchmarks.wpm_range[0],
        current_value: metrics.speedMetrics.wpm
      });
    }

    // Rhythm practice trigger
    if (metrics.rhythmAnalysis.consistency < benchmarks.rhythm_consistency) {
      triggers.push({
        type: 'rhythm_practice',
        priority: 6,
        message: `Speech rhythm needs improvement for ${target} level`,
        suggested_exercises: [
          'Practice with metronome for timing',
          'Shadow native speakers',
          'Work on stress-timed speech patterns'
        ],
        trigger_threshold: benchmarks.rhythm_consistency,
        current_value: metrics.rhythmAnalysis.consistency
      });
    }

    // Disfluency awareness trigger
    if (metrics.disfluencyMetrics.ratio > benchmarks.disfluency_threshold) {
      triggers.push({
        type: 'disfluency_awareness',
        priority: 9,
        message: `Reduce hesitations and repetitions for clearer speech`,
        suggested_exercises: [
          'Record and analyze your speech patterns',
          'Practice self-monitoring during speaking',
          'Work on planning ahead while speaking'
        ],
        trigger_threshold: benchmarks.disfluency_threshold,
        current_value: metrics.disfluencyMetrics.ratio
      });
    }

    return triggers.sort((a, b) => b.priority - a.priority);
  }

  // Utility methods
  private calculateRMS(data: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i];
    }
    return Math.sqrt(sum / data.length);
  }

  private median(arr: number[]): number {
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  private determinePausePosition(start: number, end: number, totalFrames: number): 'initial' | 'medial' | 'final' {
    if (start < totalFrames * 0.1) return 'initial';
    if (end > totalFrames * 0.9) return 'final';
    return 'medial';
  }

  private calculatePauseMetrics(pauses: PauseEvent[], duration: number) {
    const totalPauseTime = pauses.reduce((sum, pause) => sum + pause.duration, 0);
    return {
      ratio: totalPauseTime / duration,
      avgLength: pauses.length > 0 ? totalPauseTime / pauses.length : 0,
      maxLength: pauses.length > 0 ? Math.max(...pauses.map(p => p.duration)) : 0
    };
  }

  private calculateSpeedMetrics(segments: SpeechSegment[], transcript?: string) {
    const totalSpeechTime = segments.reduce((sum, seg) => sum + seg.duration, 0);
    const estimatedWords = totalSpeechTime * 2.5; // Rough estimate
    const estimatedSyllables = estimatedWords * 1.4;
    const estimatedPhonemes = estimatedWords * 4.2;

    return {
      wpm: totalSpeechTime > 0 ? (estimatedWords / totalSpeechTime) * 60 : 0,
      spm: totalSpeechTime > 0 ? (estimatedSyllables / totalSpeechTime) * 60 : 0,
      ppm: totalSpeechTime > 0 ? (estimatedPhonemes / totalSpeechTime) * 60 : 0
    };
  }

  private calculateDisfluencyMetrics(disfluencies: DisfluencyEvent[], duration: number) {
    const totalDisfluencyTime = disfluencies.reduce((sum, d) => sum + d.duration, 0);
    return {
      rate: (disfluencies.length / duration) * 60,
      ratio: totalDisfluencyTime / duration
    };
  }

  private calculateFlowScore(rhythm: RhythmAnalysis, pauses: PauseEvent[], segments: SpeechSegment[]): number {
    const rhythmScore = rhythm.consistency;
    const pauseScore = 1 - Math.min(1, pauses.length / 20); // Penalty for too many pauses
    const segmentScore = segments.length > 0 ? 1 / (1 + Math.sqrt(segments.length / 10)) : 0;

    return (rhythmScore * 0.5 + pauseScore * 0.3 + segmentScore * 0.2);
  }

  private calculateOverallFluencyScore(metrics: any): number {
    const pauseScore = Math.max(0, 1 - metrics.pauseMetrics.ratio);
    const speedScore = Math.min(1, metrics.speedMetrics.wpm / 150); // Normalize to 150 WPM
    const rhythmScore = metrics.rhythmAnalysis.consistency;
    const disfluencyScore = Math.max(0, 1 - metrics.disfluencyMetrics.ratio);
    const flowScore = metrics.flowScore;

    // Weighted combination
    return (
      pauseScore * 0.25 +
      speedScore * 0.2 +
      rhythmScore * 0.2 +
      disfluencyScore * 0.2 +
      flowScore * 0.15
    );
  }

  private determineFluencyLevel(score: number, cefrLevel: CEFRLevel): FluencyLevel {
    if (score < 0.3) return 'struggling';
    if (score < 0.5) return 'developing';
    if (score < 0.7) return 'emerging';
    if (score < 0.85) return 'proficient';
    return 'advanced';
  }

  private calculateConfidence(pauses: PauseEvent[], segments: SpeechSegment[], disfluencies: DisfluencyEvent[]): number {
    const dataPoints = pauses.length + segments.length + disfluencies.length;
    return Math.min(0.95, 0.4 + (dataPoints / 50) * 0.5); // More data = higher confidence
  }

  private identifyImprovementAreas(triggers: InterventionTrigger[]): string[] {
    return triggers.slice(0, 3).map(t => t.type); // Top 3 priority areas
  }

  private calculateStressTiming(segments: SpeechSegment[]): number {
    if (segments.length < 2) return 0.5;

    const stressedSegments = segments.filter(s => s.isStressed);
    const stressRatio = stressedSegments.length / segments.length;

    // Stress-timed languages have more regular stressed syllables
    return Math.min(1, stressRatio * 2);
  }

  // Placeholder methods for specific disfluency detection
  private detectFilledPauses(audioData: Float32Array, sampleRate: number): DisfluencyEvent[] {
    // Implementation would analyze spectral patterns for filled pauses
    return [];
  }

  private detectAudioRepetitions(audioData: Float32Array, sampleRate: number): DisfluencyEvent[] {
    // Implementation would use cross-correlation to find repeated audio segments
    return [];
  }

  private detectFalseStarts(audioData: Float32Array, sampleRate: number): DisfluencyEvent[] {
    // Implementation would detect sudden intensity changes indicating restarts
    return [];
  }

  private detectTextDisfluencies(transcript: string): DisfluencyEvent[] {
    // Implementation would analyze transcript for repetitions, false starts, etc.
    return [];
  }

  private calculatePatternRegularity(pattern: boolean[]): number {
    // Simple regularity measure - could be enhanced
    return 0.5;
  }

  /**
   * Stop real-time analysis
   */
  stopRealTimeAnalysis(): void {
    this.isAnalyzing = false;
    this.analysisBuffer = [];
    this.timeStamps = [];
  }

  /**
   * Get CEFR fluency assessment compatible with existing CEFR engine
   */
  getCEFRFluencyAssessment(metrics: FluencyMetrics): {
    fluency_score: number;
    accuracy_estimate: number;
    complexity_estimate: number;
    coherence_estimate: number;
    ttr_estimate: number;
    wpm: number;
    pause_ratio: number;
  } {
    return {
      fluency_score: metrics.overall_fluency_score,
      accuracy_estimate: Math.max(0.3, 1 - metrics.disfluency_ratio), // Rough estimate
      complexity_estimate: Math.min(0.8, metrics.words_per_minute / 200), // Based on speed
      coherence_estimate: metrics.flow_score,
      ttr_estimate: 0.45, // Would need actual transcript analysis
      wpm: metrics.words_per_minute,
      pause_ratio: metrics.pause_ratio
    };
  }
}

/**
 * Enhanced recorder integration hooks
 */
export interface FluencyRecorderCallbacks {
  onRealTimeUpdate?: (state: RealTimeFluencyState) => void;
  onInterventionTrigger?: (message: string, type: string) => void;
  onFluencyComplete?: (metrics: FluencyMetrics) => void;
}

/**
 * Factory function to create fluency analyzer with recorder integration
 */
export function createFluencyAnalyzer(): FluencyAnalyzer {
  return new FluencyAnalyzer();
}

/**
 * Integration helper for existing EnhancedRecorder component
 */
export function integrateWithEnhancedRecorder(
  analyzer: FluencyAnalyzer,
  audioContext: AudioContext,
  analyser: AnalyserNode,
  callbacks?: FluencyRecorderCallbacks
): void {
  // Initialize real-time analysis
  analyzer.initializeRealTimeAnalysis(audioContext, analyser);

  // Set up real-time monitoring with callbacks
  if (callbacks?.onRealTimeUpdate || callbacks?.onInterventionTrigger) {
    const monitor = () => {
      const state = analyzer.getRealTimeState();

      callbacks.onRealTimeUpdate?.(state);

      if (state.should_intervene && state.intervention_reason) {
        callbacks.onInterventionTrigger?.(state.intervention_reason, 'real_time');
      }

      // Continue monitoring
      setTimeout(monitor, 100);
    };

    monitor();
  }
}