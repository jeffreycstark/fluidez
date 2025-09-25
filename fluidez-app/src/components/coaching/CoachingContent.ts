/**
 * CEFR-Aligned Coaching Content Library
 *
 * Provides level-specific coaching messages, exercises, and techniques
 * for real-time speaking intervention system.
 */

import { CEFRLevel } from '../../lib/cefrEngine';
import { CoachingType } from '../../machines/enhancedSpeakingFlowMachine';

export interface CoachingMessage {
  id: string;
  level: CEFRLevel;
  type: CoachingType;
  title: string;
  message: string;
  shortMessage: string; // For quick overlays
  suggestions: string[];
  visualCue?: 'breathing' | 'rhythm' | 'speed' | 'confidence';
  duration: number; // Recommended display duration in seconds
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export interface BreathingExercise {
  id: string;
  name: string;
  description: string;
  pattern: number[]; // [inhale_seconds, hold_seconds, exhale_seconds, hold_seconds]
  cycles: number;
  visualType: 'circle' | 'bar' | 'wave';
}

export interface RhythmGuide {
  id: string;
  name: string;
  description: string;
  tempo: number; // BPM
  pattern: ('stress' | 'unstress')[];
  duration: number; // seconds
  visualType: 'metronome' | 'wave' | 'pulse';
}

// CEFR-aligned coaching messages by level and type
export const COACHING_MESSAGES: Record<CEFRLevel, Record<CoachingType, CoachingMessage[]>> = {
  A1: {
    pause_reduction: [
      {
        id: 'a1_pause_basic',
        level: 'A1',
        type: 'pause_reduction',
        title: 'Keep Going',
        message: 'Try to speak without long pauses. Even simple words are better than silence.',
        shortMessage: 'Keep speaking - don\'t worry about perfect words',
        suggestions: [
          'Use simple words you know well',
          'Take a deep breath and continue',
          'Say "um" briefly instead of long silence'
        ],
        visualCue: 'breathing',
        duration: 8,
        priority: 'high'
      },
      {
        id: 'a1_pause_encourage',
        level: 'A1',
        type: 'pause_reduction',
        title: 'You\'re Doing Great',
        message: 'Everyone pauses when learning. Focus on simple, clear communication.',
        shortMessage: 'Simple words are perfect - keep going!',
        suggestions: [
          'Use gestures to help express ideas',
          'Repeat words you know confidently',
          'Don\'t worry about grammar mistakes'
        ],
        visualCue: 'confidence',
        duration: 6,
        priority: 'medium'
      }
    ],
    speed_training: [
      {
        id: 'a1_speed_basic',
        level: 'A1',
        type: 'speed_training',
        title: 'Slow and Clear',
        message: 'Speaking slowly and clearly is perfect for A1 level. Focus on being understood.',
        shortMessage: 'Slow and clear is great - no rush!',
        suggestions: [
          'Take time to pronounce each word clearly',
          'It\'s better to be slow and correct',
          'Practice common phrases until automatic'
        ],
        visualCue: 'rhythm',
        duration: 7,
        priority: 'low'
      }
    ],
    rhythm_practice: [
      {
        id: 'a1_rhythm_simple',
        level: 'A1',
        type: 'rhythm_practice',
        title: 'Find Your Rhythm',
        message: 'Try to speak in a steady rhythm, like counting: one-two-three-four.',
        shortMessage: 'Speak like counting: one-two-three-four',
        suggestions: [
          'Count in your head while speaking',
          'Use short, simple sentences',
          'Practice with familiar words first'
        ],
        visualCue: 'rhythm',
        duration: 8,
        priority: 'medium'
      }
    ],
    disfluency_awareness: [
      {
        id: 'a1_disfluency_basic',
        level: 'A1',
        type: 'disfluency_awareness',
        title: 'It\'s Okay to Repeat',
        message: 'Repeating words is normal when learning. Take a breath and try again.',
        shortMessage: 'Breathe and try again - you\'re learning!',
        suggestions: [
          'If you repeat, pause and breathe',
          'Start with simple words you know',
          'Practice makes perfect'
        ],
        visualCue: 'breathing',
        duration: 6,
        priority: 'low'
      }
    ],
    general: [
      {
        id: 'a1_general_encourage',
        level: 'A1',
        type: 'general',
        title: 'You\'re Learning!',
        message: 'Every word you speak is progress. Keep practicing and be patient with yourself.',
        shortMessage: 'Every word is progress - keep going!',
        suggestions: [
          'Celebrate small improvements',
          'Focus on communication over perfection',
          'Use simple words confidently'
        ],
        visualCue: 'confidence',
        duration: 5,
        priority: 'low'
      }
    ]
  },

  A2: {
    pause_reduction: [
      {
        id: 'a2_pause_linking',
        level: 'A2',
        type: 'pause_reduction',
        title: 'Connect Your Ideas',
        message: 'Try linking words together with simple connectors like "and", "but", "so".',
        shortMessage: 'Use "and", "but", "so" to connect ideas',
        suggestions: [
          'Practice with "and then", "but also", "so I think"',
          'Keep sentences flowing with simple links',
          'Use filler words sparingly: "well", "you know"'
        ],
        visualCue: 'rhythm',
        duration: 9,
        priority: 'high'
      }
    ],
    speed_training: [
      {
        id: 'a2_speed_moderate',
        level: 'A2',
        type: 'speed_training',
        title: 'Steady Pace',
        message: 'Aim for a steady speaking pace. Not too slow, not too fast - find your comfort zone.',
        shortMessage: 'Find your comfortable speaking pace',
        suggestions: [
          'Practice common phrases until smooth',
          'Speed up gradually as confidence grows',
          'Focus on clear pronunciation over speed'
        ],
        visualCue: 'rhythm',
        duration: 8,
        priority: 'medium'
      }
    ],
    rhythm_practice: [
      {
        id: 'a2_rhythm_natural',
        level: 'A2',
        type: 'rhythm_practice',
        title: 'Natural Flow',
        message: 'Try to make your speech flow more naturally by stressing important words.',
        shortMessage: 'Stress important words for natural flow',
        suggestions: [
          'Emphasize key words in each sentence',
          'Use rising tone for questions, falling for statements',
          'Practice with familiar topics first'
        ],
        visualCue: 'rhythm',
        duration: 9,
        priority: 'medium'
      }
    ],
    disfluency_awareness: [
      {
        id: 'a2_disfluency_reduce',
        level: 'A2',
        type: 'disfluency_awareness',
        title: 'Smooth It Out',
        message: 'Notice when you repeat words or restart sentences. Try to plan ahead slightly.',
        shortMessage: 'Think one word ahead to avoid repetition',
        suggestions: [
          'Pause briefly to organize thoughts',
          'Practice self-correction techniques',
          'Use simple sentence structures you know well'
        ],
        visualCue: 'breathing',
        duration: 8,
        priority: 'medium'
      }
    ],
    general: [
      {
        id: 'a2_general_progress',
        level: 'A2',
        type: 'general',
        title: 'Building Confidence',
        message: 'Your speaking is improving! Focus on expressing complete thoughts clearly.',
        shortMessage: 'Express complete thoughts - you\'re improving!',
        suggestions: [
          'Practice daily conversation topics',
          'Record yourself and listen for improvements',
          'Don\'t be afraid to make mistakes'
        ],
        visualCue: 'confidence',
        duration: 7,
        priority: 'low'
      }
    ]
  },

  B1: {
    pause_reduction: [
      {
        id: 'b1_pause_fluency',
        level: 'B1',
        type: 'pause_reduction',
        title: 'Maintain Flow',
        message: 'At B1 level, work on reducing unnecessary pauses. Keep ideas flowing smoothly.',
        shortMessage: 'Reduce pauses - keep your ideas flowing',
        suggestions: [
          'Use discourse markers: "however", "therefore", "in addition"',
          'Practice circumlocution when you don\'t know a word',
          'Maintain speaking momentum even while thinking'
        ],
        visualCue: 'rhythm',
        duration: 10,
        priority: 'high'
      }
    ],
    speed_training: [
      {
        id: 'b1_speed_fluent',
        level: 'B1',
        type: 'speed_training',
        title: 'Fluent Pace',
        message: 'Aim for more fluent speaking speed while maintaining clarity and accuracy.',
        shortMessage: 'Speed up while staying clear and accurate',
        suggestions: [
          'Practice chunking phrases together',
          'Work on automatic responses for common topics',
          'Balance speed with comprehensibility'
        ],
        visualCue: 'speed',
        duration: 9,
        priority: 'medium'
      }
    ],
    rhythm_practice: [
      {
        id: 'b1_rhythm_stress',
        level: 'B1',
        type: 'rhythm_practice',
        title: 'Stress Patterns',
        message: 'Focus on English stress-timed rhythm. Emphasize content words, reduce function words.',
        shortMessage: 'Stress content words, reduce function words',
        suggestions: [
          'Practice with: STRONG-weak-STRONG-weak patterns',
          'Reduce unstressed syllables and words',
          'Listen to native speakers for rhythm models'
        ],
        visualCue: 'rhythm',
        duration: 10,
        priority: 'high'
      }
    ],
    disfluency_awareness: [
      {
        id: 'b1_disfluency_monitor',
        level: 'B1',
        type: 'disfluency_awareness',
        title: 'Self-Monitor',
        message: 'Develop awareness of your speech patterns. Notice and reduce hesitations.',
        shortMessage: 'Monitor and reduce hesitations as you speak',
        suggestions: [
          'Practice self-correction without stopping',
          'Use strategic pauses instead of filled pauses',
          'Develop backup expressions for difficult words'
        ],
        visualCue: 'breathing',
        duration: 9,
        priority: 'high'
      }
    ],
    general: [
      {
        id: 'b1_general_intermediate',
        level: 'B1',
        type: 'general',
        title: 'Intermediate Speaker',
        message: 'You\'re developing real fluency! Focus on expressing complex ideas clearly.',
        shortMessage: 'Express complex ideas - you\'re fluent!',
        suggestions: [
          'Practice explaining abstract concepts',
          'Work on giving opinions and reasons',
          'Develop narrative skills for storytelling'
        ],
        visualCue: 'confidence',
        duration: 8,
        priority: 'low'
      }
    ]
  },

  B2: {
    pause_reduction: [
      {
        id: 'b2_pause_advanced',
        level: 'B2',
        type: 'pause_reduction',
        title: 'Seamless Expression',
        message: 'Minimize pauses to achieve more natural, native-like fluency in complex topics.',
        shortMessage: 'Minimize pauses for native-like fluency',
        suggestions: [
          'Use advanced linking expressions smoothly',
          'Practice reformulation techniques mid-speech',
          'Develop automatic responses for complex ideas'
        ],
        visualCue: 'rhythm',
        duration: 10,
        priority: 'high'
      }
    ],
    speed_training: [
      {
        id: 'b2_speed_native',
        level: 'B2',
        type: 'speed_training',
        title: 'Native-like Speed',
        message: 'Work towards native-speaker pace while maintaining accuracy in complex language.',
        shortMessage: 'Approach native speed with complex language',
        suggestions: [
          'Practice rapid connected speech patterns',
          'Work on contractions and reduced forms',
          'Maintain clarity at higher speeds'
        ],
        visualCue: 'speed',
        duration: 9,
        priority: 'medium'
      }
    ],
    rhythm_practice: [
      {
        id: 'b2_rhythm_sophisticated',
        level: 'B2',
        type: 'rhythm_practice',
        title: 'Sophisticated Rhythm',
        message: 'Master complex rhythm patterns and intonation for nuanced meaning.',
        shortMessage: 'Master complex rhythm and intonation',
        suggestions: [
          'Practice varied intonation for emphasis',
          'Work on thought groups and pausing',
          'Use rhythm to convey attitude and emotion'
        ],
        visualCue: 'rhythm',
        duration: 11,
        priority: 'high'
      }
    ],
    disfluency_awareness: [
      {
        id: 'b2_disfluency_refine',
        level: 'B2',
        type: 'disfluency_awareness',
        title: 'Refine Delivery',
        message: 'Polish your delivery by eliminating remaining hesitations and repetitions.',
        shortMessage: 'Polish delivery - eliminate hesitations',
        suggestions: [
          'Practice immediate self-repair strategies',
          'Use strategic silence instead of fillers',
          'Develop confidence in complex constructions'
        ],
        visualCue: 'confidence',
        duration: 9,
        priority: 'high'
      }
    ],
    general: [
      {
        id: 'b2_general_advanced',
        level: 'B2',
        type: 'general',
        title: 'Advanced Speaker',
        message: 'Excellent progress! You can handle most speaking situations with confidence.',
        shortMessage: 'Handle most situations with confidence!',
        suggestions: [
          'Practice nuanced language for subtle meanings',
          'Work on register variation for different contexts',
          'Develop spontaneous speaking skills'
        ],
        visualCue: 'confidence',
        duration: 8,
        priority: 'low'
      }
    ]
  },

  C1: {
    pause_reduction: [
      {
        id: 'c1_pause_mastery',
        level: 'C1',
        type: 'pause_reduction',
        title: 'Fluency Mastery',
        message: 'Achieve near-native fluency with strategic pausing only for emphasis or effect.',
        shortMessage: 'Use pauses strategically for emphasis only',
        suggestions: [
          'Master strategic silence for dramatic effect',
          'Eliminate all unnecessary hesitation',
          'Use pausing as a rhetorical device'
        ],
        visualCue: 'rhythm',
        duration: 10,
        priority: 'medium'
      }
    ],
    speed_training: [
      {
        id: 'c1_speed_mastery',
        level: 'C1',
        type: 'speed_training',
        title: 'Speed Mastery',
        message: 'Vary your speaking speed appropriately for context and audience.',
        shortMessage: 'Vary speed appropriately for context',
        suggestions: [
          'Practice deliberate speed variation',
          'Match pace to content complexity',
          'Use tempo changes for emphasis'
        ],
        visualCue: 'speed',
        duration: 9,
        priority: 'low'
      }
    ],
    rhythm_practice: [
      {
        id: 'c1_rhythm_native',
        level: 'C1',
        type: 'rhythm_practice',
        title: 'Native-like Rhythm',
        message: 'Perfect your rhythm to sound completely natural in all contexts.',
        shortMessage: 'Perfect natural rhythm for all contexts',
        suggestions: [
          'Master all aspects of connected speech',
          'Use rhythm to convey complex attitudes',
          'Adapt rhythm to different speaking styles'
        ],
        visualCue: 'rhythm',
        duration: 10,
        priority: 'medium'
      }
    ],
    disfluency_awareness: [
      {
        id: 'c1_disfluency_eliminate',
        level: 'C1',
        type: 'disfluency_awareness',
        title: 'Eliminate Disfluency',
        message: 'Achieve native-like smoothness by eliminating all remaining disfluencies.',
        shortMessage: 'Achieve native-like speech smoothness',
        suggestions: [
          'Perfect immediate error correction',
          'Use sophisticated reformulation techniques',
          'Maintain flow during complex reasoning'
        ],
        visualCue: 'confidence',
        duration: 9,
        priority: 'high'
      }
    ],
    general: [
      {
        id: 'c1_general_proficient',
        level: 'C1',
        type: 'general',
        title: 'Proficient Speaker',
        message: 'You\'re speaking at an advanced level! Focus on subtle nuances and style.',
        shortMessage: 'Advanced level - focus on nuances!',
        suggestions: [
          'Perfect stylistic variation',
          'Master implicit communication',
          'Develop personal speaking style'
        ],
        visualCue: 'confidence',
        duration: 7,
        priority: 'low'
      }
    ]
  },

  C2: {
    pause_reduction: [
      {
        id: 'c2_pause_native',
        level: 'C2',
        type: 'pause_reduction',
        title: 'Native-level Fluency',
        message: 'Maintain native-speaker fluency patterns with purposeful pausing only.',
        shortMessage: 'Native-level fluency with purposeful pausing',
        suggestions: [
          'Use pauses as sophisticated rhetorical tools',
          'Perfect timing for maximum impact',
          'Master all aspects of natural flow'
        ],
        visualCue: 'confidence',
        duration: 8,
        priority: 'low'
      }
    ],
    speed_training: [
      {
        id: 'c2_speed_native',
        level: 'C2',
        type: 'speed_training',
        title: 'Native-level Speed',
        message: 'You have achieved native-like speaking speed. Maintain this excellence.',
        shortMessage: 'Maintain native-like speaking speed',
        suggestions: [
          'Continue practicing in challenging contexts',
          'Perfect speed under pressure',
          'Mentor others in fluency development'
        ],
        visualCue: 'confidence',
        duration: 6,
        priority: 'low'
      }
    ],
    rhythm_practice: [
      {
        id: 'c2_rhythm_perfect',
        level: 'C2',
        type: 'rhythm_practice',
        title: 'Perfect Rhythm',
        message: 'Your rhythm is native-like. Focus on maintaining this level across all contexts.',
        shortMessage: 'Maintain native-like rhythm across contexts',
        suggestions: [
          'Perfect performance under pressure',
          'Maintain quality in specialized contexts',
          'Continue challenging yourself with complex topics'
        ],
        visualCue: 'confidence',
        duration: 6,
        priority: 'low'
      }
    ],
    disfluency_awareness: [
      {
        id: 'c2_disfluency_mastery',
        level: 'C2',
        type: 'disfluency_awareness',
        title: 'Mastery Level',
        message: 'You have achieved mastery-level fluency. Maintain and refine your skills.',
        shortMessage: 'Mastery level - maintain and refine',
        suggestions: [
          'Focus on continuous refinement',
          'Challenge yourself with new domains',
          'Share your expertise with others'
        ],
        visualCue: 'confidence',
        duration: 6,
        priority: 'low'
      }
    ],
    general: [
      {
        id: 'c2_general_mastery',
        level: 'C2',
        type: 'general',
        title: 'Master Speaker',
        message: 'Congratulations! You have achieved mastery-level speaking proficiency.',
        shortMessage: 'Mastery level achieved - excellent work!',
        suggestions: [
          'Continue challenging yourself',
          'Explore creative and artistic expression',
          'Consider teaching or mentoring others'
        ],
        visualCue: 'confidence',
        duration: 5,
        priority: 'low'
      }
    ]
  }
};

// Breathing exercises for calming and flow
export const BREATHING_EXERCISES: BreathingExercise[] = [
  {
    id: 'basic_calm',
    name: 'Calming Breath',
    description: 'Simple breathing to reduce anxiety before speaking',
    pattern: [4, 2, 6, 2], // Inhale 4, hold 2, exhale 6, hold 2
    cycles: 3,
    visualType: 'circle'
  },
  {
    id: 'speaking_prep',
    name: 'Speaking Preparation',
    description: 'Energizing breath to prepare for active speaking',
    pattern: [3, 1, 3, 1], // Quick, energizing pattern
    cycles: 5,
    visualType: 'bar'
  },
  {
    id: 'flow_breath',
    name: 'Flow Breathing',
    description: 'Rhythmic breathing to establish speaking flow',
    pattern: [4, 0, 4, 0], // Smooth, continuous pattern
    cycles: 4,
    visualType: 'wave'
  },
  {
    id: 'confidence_boost',
    name: 'Confidence Builder',
    description: 'Deep breathing to build speaking confidence',
    pattern: [5, 3, 7, 2], // Deep, empowering pattern
    cycles: 3,
    visualType: 'circle'
  }
];

// Rhythm guides for different speaking patterns
export const RHYTHM_GUIDES: RhythmGuide[] = [
  {
    id: 'basic_rhythm',
    name: 'Basic Speaking Rhythm',
    description: 'Simple stress-unstress pattern for beginners',
    tempo: 60, // 60 BPM - slow and steady
    pattern: ['stress', 'unstress', 'stress', 'unstress'],
    duration: 15,
    visualType: 'metronome'
  },
  {
    id: 'natural_flow',
    name: 'Natural Flow',
    description: 'More natural speaking rhythm with varied patterns',
    tempo: 80, // 80 BPM - moderate pace
    pattern: ['stress', 'unstress', 'unstress', 'stress', 'unstress'],
    duration: 20,
    visualType: 'wave'
  },
  {
    id: 'confident_pace',
    name: 'Confident Pace',
    description: 'Strong, confident speaking rhythm',
    tempo: 100, // 100 BPM - confident pace
    pattern: ['stress', 'stress', 'unstress', 'stress'],
    duration: 18,
    visualType: 'pulse'
  },
  {
    id: 'fluent_speech',
    name: 'Fluent Speech',
    description: 'Advanced rhythm for fluent, native-like speech',
    tempo: 120, // 120 BPM - fluent pace
    pattern: ['stress', 'unstress', 'unstress', 'stress', 'unstress', 'unstress'],
    duration: 25,
    visualType: 'wave'
  }
];

// Utility functions for content selection
export class CoachingContentManager {
  /**
   * Get appropriate coaching message based on level, type, and context
   */
  static getCoachingMessage(
    level: CEFRLevel,
    type: CoachingType,
    priority?: 'low' | 'medium' | 'high' | 'critical'
  ): CoachingMessage {
    const messages = COACHING_MESSAGES[level]?.[type] || [];

    if (messages.length === 0) {
      // Fallback to B1 if no messages for current level
      const fallbackMessages = COACHING_MESSAGES.B1[type] || [];
      if (fallbackMessages.length > 0) {
        return fallbackMessages[0];
      }
    }

    // Filter by priority if specified
    let filteredMessages = messages;
    if (priority) {
      filteredMessages = messages.filter(msg => msg.priority === priority);
      if (filteredMessages.length === 0) {
        filteredMessages = messages; // Fallback to any message
      }
    }

    // Return random message from filtered set
    return filteredMessages[Math.floor(Math.random() * filteredMessages.length)];
  }

  /**
   * Get breathing exercise based on context
   */
  static getBreathingExercise(context: 'calm' | 'prep' | 'flow' | 'confidence'): BreathingExercise {
    const exerciseMap = {
      calm: 'basic_calm',
      prep: 'speaking_prep',
      flow: 'flow_breath',
      confidence: 'confidence_boost'
    };

    const exerciseId = exerciseMap[context];
    return BREATHING_EXERCISES.find(ex => ex.id === exerciseId) || BREATHING_EXERCISES[0];
  }

  /**
   * Get rhythm guide based on level and context
   */
  static getRhythmGuide(level: CEFRLevel, context?: 'basic' | 'natural' | 'confident' | 'fluent'): RhythmGuide {
    // Map CEFR levels to appropriate rhythm guides
    const levelMap: Record<CEFRLevel, string> = {
      A1: 'basic_rhythm',
      A2: 'basic_rhythm',
      B1: 'natural_flow',
      B2: 'confident_pace',
      C1: 'fluent_speech',
      C2: 'fluent_speech'
    };

    const guideId = context ? `${context}_rhythm` : levelMap[level];
    const guide = RHYTHM_GUIDES.find(g => g.id === guideId);

    if (!guide) {
      // Fallback based on level
      return RHYTHM_GUIDES.find(g => g.id === levelMap[level]) || RHYTHM_GUIDES[0];
    }

    return guide;
  }

  /**
   * Get progressive coaching messages for a session
   */
  static getProgressiveCoaching(
    level: CEFRLevel,
    type: CoachingType,
    sessionProgress: number // 0.0 to 1.0
  ): CoachingMessage {
    const messages = COACHING_MESSAGES[level]?.[type] || [];

    if (messages.length <= 1) {
      return this.getCoachingMessage(level, type);
    }

    // Early session: encouraging, basic messages
    // Later session: more advanced, specific messages
    const messageIndex = Math.min(
      Math.floor(sessionProgress * messages.length),
      messages.length - 1
    );

    return messages[messageIndex];
  }

  /**
   * Determine if intervention should be shown based on coaching sensitivity
   */
  static shouldShowIntervention(
    coachingSensitivity: 'low' | 'medium' | 'high',
    triggerPriority: 'low' | 'medium' | 'high' | 'critical',
    timeSinceLastIntervention: number // in seconds
  ): boolean {
    const sensitivityThresholds = {
      low: { minTime: 60, priorities: ['critical'] },
      medium: { minTime: 30, priorities: ['high', 'critical'] },
      high: { minTime: 15, priorities: ['medium', 'high', 'critical'] }
    };

    const threshold = sensitivityThresholds[coachingSensitivity];

    return timeSinceLastIntervention >= threshold.minTime &&
           threshold.priorities.includes(triggerPriority);
  }
}

export default CoachingContentManager;