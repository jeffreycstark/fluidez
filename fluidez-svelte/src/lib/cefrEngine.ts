/**
 * CEFR Assessment Engine
 *
 * Scientific language level determination using multi-modal assessment data
 * Implements CEFR framework (A1-C2) with confidence scoring and evidence tracking
 */

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type SkillArea = 'speaking' | 'listening' | 'reading' | 'writing';

// CEFR level numeric mapping for calculations
const CEFR_LEVEL_VALUES: Record<CEFRLevel, number> = {
  'A1': 1,
  'A2': 2,
  'B1': 3,
  'B2': 4,
  'C1': 5,
  'C2': 6
};

const LEVEL_NAMES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

// Reverse mapping from numeric to level
function numericToLevel(value: number): CEFRLevel {
  const index = Math.max(0, Math.min(5, Math.round(value) - 1));
  return LEVEL_NAMES[index];
}

export interface CEFRSkillScore {
  score: number; // 0.0 - 1.0 normalized score
  confidence: number; // 0.0 - 1.0 confidence in the score
  evidence_count: number; // Number of assessment data points
  raw_metrics?: Record<string, number | string>; // Raw assessment metrics
}

export interface CEFREvidence {
  type: string; // 'speaking_task', 'reading_passage', 'placement_item', etc.
  task_id?: string;
  score: number;
  metrics: Record<string, number>;
  timestamp: string;
  weight: number; // Relative importance of this evidence
}

export interface CEFRAssessment {
  learner_id: string;
  level: CEFRLevel;
  confidence: number;
  skill_scores: Record<SkillArea, CEFRSkillScore>;
  evidence: CEFREvidence[];
  assessment_type: 'placement' | 'progress' | 'final' | 'adaptive';
  trigger_event?: string;
  assessed_at: string;
}

// CEFR level thresholds and boundaries
const CEFR_THRESHOLDS = {
  A1: { min: 0.0, max: 0.2 },
  A2: { min: 0.2, max: 0.4 },
  B1: { min: 0.4, max: 0.6 },
  B2: { min: 0.6, max: 0.8 },
  C1: { min: 0.8, max: 0.95 },
  C2: { min: 0.95, max: 1.0 }
};

// Skill area weights for overall level calculation
const SKILL_WEIGHTS: Record<SkillArea, number> = {
  speaking: 0.3,  // Speaking is highly weighted for oral proficiency
  listening: 0.3, // Listening is crucial for comprehension
  reading: 0.2,   // Reading important for academic/professional contexts
  writing: 0.2    // Writing important but often developed last
};

/**
 * Core CEFR Engine class for level assessment and calculation
 */
export class CEFREngine {
  /**
   * Calculate overall CEFR level from individual skill scores
   */
  static calculateOverallLevel(skillScores: Record<SkillArea, CEFRSkillScore>): {
    level: CEFRLevel;
    confidence: number;
    breakdown: Record<SkillArea, { level: CEFRLevel; contribution: number }>;
  } {
    let weightedSum = 0;
    let totalWeight = 0;
    let confidenceSum = 0;
    let validSkills = 0;

    const breakdown: Record<SkillArea, { level: CEFRLevel; contribution: number }> = {} as any;

    for (const [skill, skillData] of Object.entries(skillScores) as [SkillArea, CEFRSkillScore][]) {
      if (skillData.evidence_count > 0) {
        const weight = SKILL_WEIGHTS[skill] * skillData.confidence;
        weightedSum += skillData.score * weight;
        totalWeight += weight;
        confidenceSum += skillData.confidence;
        validSkills++;

        breakdown[skill] = {
          level: this.scoreToLevel(skillData.score),
          contribution: weight / SKILL_WEIGHTS[skill] // Normalize by base weight
        };
      }
    }

    if (validSkills === 0) {
      return {
        level: 'A1',
        confidence: 0,
        breakdown
      };
    }

    const overallScore = weightedSum / totalWeight;
    const averageConfidence = confidenceSum / validSkills;

    return {
      level: this.scoreToLevel(overallScore),
      confidence: averageConfidence,
      breakdown
    };
  }

  /**
   * Convert normalized score (0.0-1.0) to CEFR level
   */
  static scoreToLevel(score: number): CEFRLevel {
    for (const [level, threshold] of Object.entries(CEFR_THRESHOLDS)) {
      if (score >= threshold.min && score < threshold.max) {
        return level as CEFRLevel;
      }
    }
    return score >= 0.95 ? 'C2' : 'A1';
  }

  /**
   * Convert CEFR level to normalized score (midpoint of range)
   */
  static levelToScore(level: CEFRLevel): number {
    const threshold = CEFR_THRESHOLDS[level];
    return (threshold.min + threshold.max) / 2;
  }

  /**
   * Calculate confidence score based on evidence quality and quantity
   */
  static calculateConfidence(evidence: CEFREvidence[], skillArea: SkillArea): number {
    if (evidence.length === 0) return 0;

    const relevantEvidence = evidence.filter(e =>
      e.type.includes(skillArea) ||
      (skillArea === 'speaking' && e.type.includes('audio')) ||
      (skillArea === 'reading' && e.type.includes('passage'))
    );

    if (relevantEvidence.length === 0) return 0.1; // Minimal confidence

    // Base confidence from quantity of evidence
    const quantityFactor = Math.min(1.0, relevantEvidence.length / 5); // Plateau at 5 pieces

    // Quality factor based on evidence weights and recency
    const now = Date.now();
    let qualitySum = 0;
    let weightSum = 0;

    for (const evidence of relevantEvidence) {
      const age = (now - new Date(evidence.timestamp).getTime()) / (1000 * 60 * 60 * 24); // days
      const recencyFactor = Math.exp(-age / 30); // Decay with 30-day half-life

      const adjustedWeight = evidence.weight * recencyFactor;
      qualitySum += adjustedWeight;
      weightSum += adjustedWeight;
    }

    const qualityFactor = weightSum / relevantEvidence.length;

    // Combine factors with diminishing returns
    return Math.min(0.95, 0.3 + (quantityFactor * 0.4) + (qualityFactor * 0.3));
  }

  /**
   * Assess speaking skill from audio analysis metrics
   */
  static assessSpeakingSkill(metrics: {
    fluency?: number;      // 0.0-1.0 based on pause patterns
    accuracy?: number;     // 0.0-1.0 based on grammar/pronunciation
    complexity?: number;   // 0.0-1.0 based on vocabulary/structures used
    coherence?: number;    // 0.0-1.0 based on logical flow
    ttr?: number;         // Type-token ratio for vocabulary diversity
    wpm?: number;         // Words per minute
    pause_ratio?: number; // Proportion of silence
  }): CEFRSkillScore {
    const {
      fluency = 0.5,
      accuracy = 0.5,
      complexity = 0.5,
      coherence = 0.5,
      ttr = 0.4,
      wpm = 120,
      pause_ratio = 0.3
    } = metrics;

    // Normalize WPM and pause ratio to 0-1 scale
    const normalizedWpm = Math.min(1.0, Math.max(0.0, (wpm - 60) / 140)); // 60-200 WPM range
    const normalizedPauseRatio = Math.max(0.0, 1.0 - pause_ratio); // Lower pause ratio = higher score

    // Weight the different aspects of speaking
    const score = (
      fluency * 0.25 +
      accuracy * 0.25 +
      complexity * 0.2 +
      coherence * 0.15 +
      ttr * 0.1 +
      normalizedWpm * 0.025 +
      normalizedPauseRatio * 0.025
    );

    // Confidence based on how many metrics we have
    const availableMetrics = Object.keys(metrics).length;
    const confidence = Math.min(0.9, 0.3 + (availableMetrics / 10));

    return {
      score: Math.max(0.0, Math.min(1.0, score)),
      confidence,
      evidence_count: 1,
      raw_metrics: metrics
    };
  }

  /**
   * Assess reading skill from comprehension performance
   */
  static assessReadingSkill(metrics: {
    comprehension_score?: number;  // 0.0-1.0 correct answers
    reading_speed?: number;        // Words per minute
    passage_level?: CEFRLevel;     // CEFR level of the passage
    question_difficulty?: number;  // Average difficulty of questions answered
    time_efficiency?: number;      // How efficiently time was used
  }): CEFRSkillScore {
    const {
      comprehension_score = 0.5,
      reading_speed = 150,
      passage_level = 'B1',
      question_difficulty = 0.5,
      time_efficiency = 0.5
    } = metrics;

    // Adjust score based on passage difficulty
    const levelMultiplier = this.levelToScore(passage_level);
    const adjustedComprehension = comprehension_score * (0.5 + levelMultiplier * 0.5);

    // Normalize reading speed (120-300 WPM typical range)
    const normalizedSpeed = Math.min(1.0, Math.max(0.0, (reading_speed - 80) / 200));

    const score = (
      adjustedComprehension * 0.5 +
      question_difficulty * 0.25 +
      normalizedSpeed * 0.15 +
      time_efficiency * 0.1
    );

    return {
      score: Math.max(0.0, Math.min(1.0, score)),
      confidence: 0.8, // Reading assessments tend to be quite reliable
      evidence_count: 1,
      raw_metrics: metrics
    };
  }

  /**
   * Generate adaptive interventions based on CEFR assessment gaps
   */
  static generateInterventions(
    currentAssessment: CEFRAssessment,
    targetLevel?: CEFRLevel
  ): Array<{
    skill_area: SkillArea;
    current_level: CEFRLevel;
    target_level: CEFRLevel;
    priority: number;
    intervention_type: string;
    description: string;
  }> {
    const interventions = [];
    const target = targetLevel || this.getNextLevel(currentAssessment.level);

    for (const [skill, skillData] of Object.entries(currentAssessment.skill_scores) as [SkillArea, CEFRSkillScore][]) {
      const currentLevel = this.scoreToLevel(skillData.score);
      const levelGap = CEFR_LEVEL_VALUES[target] - CEFR_LEVEL_VALUES[currentLevel];

      if (levelGap > 0) {
        interventions.push({
          skill_area: skill,
          current_level: currentLevel,
          target_level: target,
          priority: levelGap * (1 - skillData.confidence) * SKILL_WEIGHTS[skill],
          intervention_type: this.getInterventionType(skill, currentLevel, target),
          description: this.getInterventionDescription(skill, currentLevel, target)
        });
      }
    }

    return interventions.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get the next CEFR level progression
   */
  static getNextLevel(currentLevel: CEFRLevel): CEFRLevel {
    const currentIndex = LEVEL_NAMES.indexOf(currentLevel);
    return LEVEL_NAMES[Math.min(currentIndex + 1, LEVEL_NAMES.length - 1)];
  }

  /**
   * Determine appropriate intervention type based on skill and level gap
   */
  private static getInterventionType(
    skill: SkillArea,
    current: CEFRLevel,
    target: CEFRLevel
  ): string {
    const gap = CEFR_LEVEL_VALUES[target] - CEFR_LEVEL_VALUES[current];

    const interventionMap: Record<SkillArea, Record<number, string>> = {
      speaking: {
        1: 'pronunciation_focus',
        2: 'fluency_building',
        3: 'complexity_expansion'
      },
      listening: {
        1: 'comprehension_practice',
        2: 'speed_training',
        3: 'accent_exposure'
      },
      reading: {
        1: 'vocabulary_building',
        2: 'speed_improvement',
        3: 'critical_analysis'
      },
      writing: {
        1: 'structure_practice',
        2: 'style_development',
        3: 'academic_writing'
      }
    };

    return interventionMap[skill][Math.min(gap, 3)] || 'general_practice';
  }

  /**
   * Generate human-readable intervention descriptions
   */
  private static getInterventionDescription(
    skill: SkillArea,
    current: CEFRLevel,
    target: CEFRLevel
  ): string {
    const descriptions = {
      speaking: {
        A1: 'Focus on basic pronunciation and simple sentence structures',
        A2: 'Practice everyday conversations and expand vocabulary',
        B1: 'Develop fluency in familiar topics and reduce hesitation',
        B2: 'Work on complex grammar structures and natural expression',
        C1: 'Refine sophisticated language use and cultural nuances',
        C2: 'Perfect native-like fluency and idiomatic expressions'
      },
      listening: {
        A1: 'Practice with slow, clear speech on familiar topics',
        A2: 'Work on understanding everyday conversations',
        B1: 'Listen to various accents and faster natural speech',
        B2: 'Understand complex discussions and implied meanings',
        C1: 'Master nuanced language and specialized vocabulary',
        C2: 'Achieve native-level comprehension across all contexts'
      },
      reading: {
        A1: 'Build basic vocabulary and short text comprehension',
        A2: 'Practice with simple articles and personal communications',
        B1: 'Read longer texts and understand main ideas clearly',
        B2: 'Tackle complex articles and abstract concepts',
        C1: 'Master sophisticated texts with subtle meanings',
        C2: 'Read any text with full comprehension and critical analysis'
      },
      writing: {
        A1: 'Practice basic sentence construction and simple descriptions',
        A2: 'Write short messages and simple personal texts',
        B1: 'Develop coherent texts on familiar topics',
        B2: 'Create well-structured arguments and detailed descriptions',
        C1: 'Master sophisticated writing styles and complex ideas',
        C2: 'Write with native-level precision and stylistic flexibility'
      }
    };

    return descriptions[skill][target] || `Improve ${skill} skills from ${current} to ${target} level`;
  }

  /**
   * Predict time to reach target level based on current progress
   */
  static predictProgressTime(
    currentAssessment: CEFRAssessment,
    targetLevel: CEFRLevel,
    learningIntensity: 'low' | 'medium' | 'high' = 'medium'
  ): {
    estimated_weeks: number;
    confidence: number;
    bottleneck_skill: SkillArea;
  } {
    const intensityMultipliers = {
      low: 1.5,    // Casual learning
      medium: 1.0, // Regular practice
      high: 0.7    // Intensive study
    };

    // Base weeks per CEFR level (research-based estimates)
    const weeksPerLevel = {
      'A1-A2': 12,
      'A2-B1': 16,
      'B1-B2': 20,
      'B2-C1': 24,
      'C1-C2': 30
    };

    const currentValue = CEFR_LEVEL_VALUES[currentAssessment.level];
    const targetValue = CEFR_LEVEL_VALUES[targetLevel];
    const levelGap = targetValue - currentValue;

    if (levelGap <= 0) {
      return {
        estimated_weeks: 0,
        confidence: 1.0,
        bottleneck_skill: 'speaking'
      };
    }

    // Find bottleneck skill (lowest scoring skill)
    let bottleneckSkill: SkillArea = 'speaking';
    let lowestScore = 1.0;

    for (const [skill, skillData] of Object.entries(currentAssessment.skill_scores) as [SkillArea, CEFRSkillScore][]) {
      if (skillData.score < lowestScore) {
        lowestScore = skillData.score;
        bottleneckSkill = skill;
      }
    }

    // Calculate base time requirement
    const baseWeeks = levelGap * 16; // Average weeks per level
    const adjustedWeeks = baseWeeks * intensityMultipliers[learningIntensity];

    // Adjust based on confidence in current assessment
    const confidenceAdjustment = (2 - currentAssessment.confidence);

    const estimatedWeeks = Math.round(adjustedWeeks * confidenceAdjustment);

    return {
      estimated_weeks: estimatedWeeks,
      confidence: Math.max(0.3, currentAssessment.confidence - 0.2),
      bottleneck_skill: bottleneckSkill
    };
  }
}