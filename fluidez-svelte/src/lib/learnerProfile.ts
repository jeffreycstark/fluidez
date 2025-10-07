/**
 * Learner Profile System
 *
 * Manages learner progression, CEFR assessments, and personalized learning paths
 * Integrates with CEFR engine for level calculations and adaptive interventions
 */

import { supabase } from './supabase';
import type { CEFRLevel, CEFRAssessment, CEFREvidence, SkillArea } from './cefrEngine';
import { CEFREngine } from './cefrEngine';

export interface LearnerProfile {
  id: string;
  email?: string;
  name?: string;
  current_level?: CEFRLevel;
  target_level?: CEFRLevel;
  native_language?: string;
  learning_goals: string[];
  placement_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface LearnerProgressStats {
  total_attempts: number;
  total_practice_time: number; // minutes
  streak_days: number;
  last_active: string;
  skill_progression: Record<SkillArea, {
    current_score: number;
    improvement_rate: number;
    practice_sessions: number;
  }>;
}

export interface LearningRecommendation {
  type: 'skill_focus' | 'content_suggestion' | 'practice_reminder' | 'level_progression';
  priority: number;
  title: string;
  description: string;
  action_url?: string;
  estimated_time?: number; // minutes
}

/**
 * Learner Profile Manager - handles learner data and progression tracking
 */
export class LearnerProfileManager {
  /**
   * Create or update learner profile
   */
  static async createOrUpdateProfile(profileData: Partial<LearnerProfile>): Promise<LearnerProfile> {
    const { data, error } = await supabase
      .from('learners')
      .upsert(profileData, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      console.error('Error creating/updating learner profile:', error);
      throw new Error(`Failed to update learner profile: ${error.message}`);
    }

    return data;
  }

  /**
   * Get learner profile by ID
   */
  static async getProfile(learnerId: string): Promise<LearnerProfile | null> {
    const { data, error } = await supabase
      .from('learners')
      .select('*')
      .eq('id', learnerId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Profile doesn't exist
      }
      console.error('Error fetching learner profile:', error);
      throw new Error(`Failed to fetch learner profile: ${error.message}`);
    }

    return data;
  }

  /**
   * Record a new CEFR assessment for the learner
   */
  static async recordAssessment(
    learnerId: string,
    assessmentData: Omit<CEFRAssessment, 'learner_id' | 'assessed_at'>
  ): Promise<CEFRAssessment> {
    const assessment: CEFRAssessment = {
      ...assessmentData,
      learner_id: learnerId,
      assessed_at: new Date().toISOString()
    };

    // Insert the assessment
    const { data, error } = await supabase
      .from('cefr_assessments')
      .insert({
        learner_id: assessment.learner_id,
        level: assessment.level,
        confidence: assessment.confidence,
        skill_scores: assessment.skill_scores,
        evidence: assessment.evidence,
        assessment_type: assessment.assessment_type,
        trigger_event: assessment.trigger_event
      })
      .select()
      .single();

    if (error) {
      console.error('Error recording assessment:', error);
      throw new Error(`Failed to record assessment: ${error.message}`);
    }

    // Update learner's current level if this is a placement or significant assessment
    if (assessmentData.assessment_type === 'placement' ||
        (assessmentData.assessment_type === 'progress' && assessmentData.confidence > 0.8)) {
      await this.updateCurrentLevel(learnerId, assessment.level);
    }

    return { ...assessment, assessed_at: data.assessed_at };
  }

  /**
   * Update learner's current CEFR level
   */
  static async updateCurrentLevel(learnerId: string, newLevel: CEFRLevel): Promise<void> {
    const { error } = await supabase
      .from('learners')
      .update({
        current_level: newLevel,
        updated_at: new Date().toISOString()
      })
      .eq('id', learnerId);

    if (error) {
      console.error('Error updating current level:', error);
      throw new Error(`Failed to update current level: ${error.message}`);
    }
  }

  /**
   * Get latest CEFR assessment for learner
   */
  static async getLatestAssessment(learnerId: string): Promise<CEFRAssessment | null> {
    const { data, error } = await supabase
      .from('cefr_assessments')
      .select('*')
      .eq('learner_id', learnerId)
      .order('assessed_at', { ascending: false })
      .limit(1)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No assessments found
      }
      console.error('Error fetching latest assessment:', error);
      throw new Error(`Failed to fetch latest assessment: ${error.message}`);
    }

    return data;
  }

  /**
   * Get progression history for learner
   */
  static async getProgressionHistory(
    learnerId: string,
    limit: number = 10
  ): Promise<CEFRAssessment[]> {
    const { data, error } = await supabase
      .from('cefr_assessments')
      .select('*')
      .eq('learner_id', learnerId)
      .order('assessed_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error fetching progression history:', error);
      throw new Error(`Failed to fetch progression history: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Calculate comprehensive progress statistics
   */
  static async calculateProgressStats(learnerId: string): Promise<LearnerProgressStats> {
    // Get all attempts for this learner
    const { data: attempts, error: attemptsError } = await supabase
      .from('attempts')
      .select('*')
      .eq('learner_id_ref', learnerId)
      .order('started_at', { ascending: false });

    if (attemptsError) {
      console.error('Error fetching attempts:', attemptsError);
      throw new Error(`Failed to fetch attempts: ${attemptsError.message}`);
    }

    // Get recent assessments for skill progression
    const { data: assessments, error: assessmentsError } = await supabase
      .from('cefr_assessments')
      .select('*')
      .eq('learner_id', learnerId)
      .order('assessed_at', { ascending: false })
      .limit(20);

    if (assessmentsError) {
      console.error('Error fetching assessments:', assessmentsError);
      throw new Error(`Failed to fetch assessments: ${assessmentsError.message}`);
    }

    // Calculate total practice time (estimate from attempts)
    const totalPracticeTime = (attempts || []).reduce((total, attempt) => {
      if (attempt.finished_at && attempt.started_at) {
        const duration = new Date(attempt.finished_at).getTime() -
                        new Date(attempt.started_at).getTime();
        return total + Math.max(0, duration / (1000 * 60)); // Convert to minutes
      }
      return total;
    }, 0);

    // Calculate streak (consecutive days with activity)
    let streakDays = 0;
    const today = new Date();

    for (let i = 0; i < 365; i++) { // Check up to 1 year
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - i);
      checkDate.setHours(0, 0, 0, 0);

      const hasActivity = (attempts || []).some(attempt => {
        const attemptDate = new Date(attempt.started_at);
        attemptDate.setHours(0, 0, 0, 0);
        return attemptDate.getTime() === checkDate.getTime();
      });

      if (hasActivity) {
        streakDays++;
      } else if (i > 0) {
        break; // Streak is broken
      }
    }

    // Calculate skill progression
    const skillProgression: Record<SkillArea, any> = {
      speaking: { current_score: 0, improvement_rate: 0, practice_sessions: 0 },
      listening: { current_score: 0, improvement_rate: 0, practice_sessions: 0 },
      reading: { current_score: 0, improvement_rate: 0, practice_sessions: 0 },
      writing: { current_score: 0, improvement_rate: 0, practice_sessions: 0 }
    };

    if (assessments && assessments.length > 0) {
      const latest = assessments[0];

      for (const skill of ['speaking', 'listening', 'reading', 'writing'] as SkillArea[]) {
        skillProgression[skill].current_score = latest.skill_scores[skill]?.score || 0;

        // Calculate improvement rate from historical data
        if (assessments.length > 1) {
          const earliest = assessments[assessments.length - 1];
          const oldScore = earliest.skill_scores[skill]?.score || 0;
          const newScore = latest.skill_scores[skill]?.score || 0;
          const timeSpan = new Date(latest.assessed_at).getTime() -
                          new Date(earliest.assessed_at).getTime();
          const daysDiff = timeSpan / (1000 * 60 * 60 * 24);

          if (daysDiff > 0) {
            skillProgression[skill].improvement_rate = (newScore - oldScore) / daysDiff;
          }
        }

        // Count practice sessions per skill (approximate from attempts)
        skillProgression[skill].practice_sessions = (attempts || []).filter(attempt =>
          attempt.meta?.skill_focus === skill
        ).length;
      }
    }

    return {
      total_attempts: (attempts || []).length,
      total_practice_time: Math.round(totalPracticeTime),
      streak_days: streakDays,
      last_active: (attempts && attempts.length > 0)
        ? attempts[0].started_at
        : new Date().toISOString(),
      skill_progression: skillProgression
    };
  }

  /**
   * Generate personalized learning recommendations
   */
  static async generateRecommendations(learnerId: string): Promise<LearningRecommendation[]> {
    const profile = await this.getProfile(learnerId);
    const latestAssessment = await this.getLatestAssessment(learnerId);
    const progressStats = await this.calculateProgressStats(learnerId);

    if (!profile || !latestAssessment) {
      return [{
        type: 'practice_reminder',
        priority: 10,
        title: 'Complete Your Placement Test',
        description: 'Take our comprehensive assessment to get personalized recommendations.',
        action_url: '/placement-test',
        estimated_time: 25
      }];
    }

    const recommendations: LearningRecommendation[] = [];

    // Generate skill-focused recommendations using CEFR engine
    const interventions = CEFREngine.generateInterventions(
      latestAssessment,
      profile.target_level
    );

    for (const intervention of interventions.slice(0, 3)) { // Top 3 priorities
      recommendations.push({
        type: 'skill_focus',
        priority: intervention.priority * 10,
        title: `Improve ${intervention.skill_area.charAt(0).toUpperCase() + intervention.skill_area.slice(1)}`,
        description: intervention.description,
        action_url: `/${intervention.skill_area}-practice`,
        estimated_time: 20
      });
    }

    // Check for progression opportunities
    if (latestAssessment.confidence > 0.85 &&
        profile.current_level &&
        profile.target_level &&
        CEFREngine.getNextLevel(profile.current_level) === profile.target_level) {

      recommendations.push({
        type: 'level_progression',
        priority: 8,
        title: 'Ready for Next Level?',
        description: `Your skills suggest you might be ready for ${profile.target_level} level. Take a progress assessment to confirm.`,
        action_url: '/progress-test',
        estimated_time: 15
      });
    }

    // Practice consistency recommendations
    if (progressStats.streak_days === 0) {
      recommendations.push({
        type: 'practice_reminder',
        priority: 6,
        title: 'Resume Your Learning Journey',
        description: 'Keep your momentum going with a quick practice session.',
        estimated_time: 10
      });
    } else if (progressStats.streak_days >= 7) {
      recommendations.push({
        type: 'practice_reminder',
        priority: 3,
        title: 'Great Streak! Keep It Up',
        description: `You've practiced for ${progressStats.streak_days} days straight. Amazing consistency!`,
        estimated_time: 15
      });
    }

    // Content suggestions based on improvement areas
    const weakestSkill = Object.entries(progressStats.skill_progression)
      .sort(([,a], [,b]) => a.current_score - b.current_score)[0];

    if (weakestSkill) {
      const [skill] = weakestSkill;
      recommendations.push({
        type: 'content_suggestion',
        priority: 7,
        title: `Targeted ${skill.charAt(0).toUpperCase() + skill.slice(1)} Practice`,
        description: `Focus on your ${skill} skills with personalized exercises.`,
        action_url: `/${skill}-practice`,
        estimated_time: 20
      });
    }

    // Sort by priority and return top recommendations
    return recommendations
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 5);
  }

  /**
   * Process learning session data and update assessments
   */
  static async processLearningSession(
    learnerId: string,
    sessionData: {
      skill_area: SkillArea;
      performance_metrics: Record<string, number>;
      duration_minutes: number;
      items_completed: string[];
      success_rate: number;
    }
  ): Promise<void> {
    // Get current profile and assessment
    const profile = await this.getProfile(learnerId);
    const latestAssessment = await this.getLatestAssessment(learnerId);

    if (!profile || !latestAssessment) {
      console.warn('Cannot process session without profile or assessment');
      return;
    }

    // Create evidence from session
    const evidence: CEFREvidence = {
      type: `${sessionData.skill_area}_practice`,
      score: sessionData.success_rate,
      metrics: {
        ...sessionData.performance_metrics,
        duration_minutes: sessionData.duration_minutes,
        items_completed: sessionData.items_completed.length
      },
      timestamp: new Date().toISOString(),
      weight: Math.min(1.0, sessionData.duration_minutes / 20) // Weight by session length
    };

    // Update skill score based on session performance
    const updatedSkillScores = { ...latestAssessment.skill_scores };
    const currentSkill = updatedSkillScores[sessionData.skill_area];

    if (currentSkill) {
      // Weighted average of current score and session performance
      const sessionWeight = 0.1; // New sessions have 10% influence
      const newScore = (currentSkill.score * (1 - sessionWeight)) +
                      (sessionData.success_rate * sessionWeight);

      currentSkill.score = newScore;
      currentSkill.evidence_count += 1;
      currentSkill.confidence = CEFREngine.calculateConfidence(
        [...latestAssessment.evidence, evidence],
        sessionData.skill_area
      );
    }

    // Calculate new overall level
    const overallAssessment = CEFREngine.calculateOverallLevel(updatedSkillScores);

    // Record progressive assessment if there's significant change
    const levelChanged = overallAssessment.level !== latestAssessment.level;
    const confidenceImproved = overallAssessment.confidence > latestAssessment.confidence + 0.1;

    if (levelChanged || confidenceImproved) {
      await this.recordAssessment(learnerId, {
        level: overallAssessment.level,
        confidence: overallAssessment.confidence,
        skill_scores: updatedSkillScores,
        evidence: [...latestAssessment.evidence, evidence],
        assessment_type: 'adaptive',
        trigger_event: `${sessionData.skill_area}_practice_session`
      });
    }
  }

  /**
   * Mark placement test as completed
   */
  static async completePlacementTest(learnerId: string): Promise<void> {
    const { error } = await supabase
      .from('learners')
      .update({
        placement_completed: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', learnerId);

    if (error) {
      console.error('Error marking placement test complete:', error);
      throw new Error(`Failed to mark placement test complete: ${error.message}`);
    }
  }
}