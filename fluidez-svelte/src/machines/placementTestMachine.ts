/**
 * Placement Test State Machine
 *
 * Adaptive CEFR placement test using XState v5
 * Implements 3-phase assessment: screener → skill assessment → confirmation
 */

import { createMachine, assign, fromPromise } from 'xstate';
import type { CEFRLevel } from '../lib/cefrEngine';
import { CEFREngine } from '../lib/cefrEngine';

export interface PlacementTestItem {
  id: string;
  type: 'multiple_choice' | 'cloze' | 'audio_response' | 'image_description';
  level: CEFRLevel;
  skill_area: 'speaking' | 'listening' | 'reading' | 'writing' | 'grammar' | 'vocabulary';
  prompt: string;
  options?: Record<string, string>;
  correct_answer: string;
  difficulty: number; // 0.0 - 1.0
  estimated_seconds: number;
}

export interface PlacementResponse {
  item_id: string;
  user_answer: string;
  is_correct: boolean;
  response_time: number; // milliseconds
  confidence: number; // 0.0 - 1.0, user's confidence in their answer
}

export interface AdaptiveState {
  estimated_level: CEFRLevel;
  confidence: number;
  items_attempted: number;
  skill_scores: Record<string, number>;
}

export interface PlacementTestContext {
  learner_id: string;

  // Test progress
  current_phase: 'screener' | 'skill_assessment' | 'confirmation' | 'completed';
  start_time: number;

  // Current item
  current_item: PlacementTestItem | null;
  current_item_index: number;
  item_start_time: number;

  // Item banks
  screener_items: PlacementTestItem[];
  skill_items: PlacementTestItem[];
  confirmation_items: PlacementTestItem[];

  // Responses
  responses: PlacementResponse[];

  // Adaptive assessment state
  adaptive_state: AdaptiveState;

  // Final results
  final_level: CEFRLevel | null;
  final_confidence: number;
  skill_breakdown: Record<string, { level: CEFRLevel; confidence: number }>;

  // UI state
  is_loading: boolean;
  error_message: string | null;
  time_remaining: number; // seconds
}

export type PlacementTestEvent =
  | { type: 'START_TEST'; learner_id: string }
  | { type: 'ITEM_LOADED'; item: PlacementTestItem }
  | { type: 'SUBMIT_ANSWER'; answer: string; confidence?: number }
  | { type: 'TIMEOUT' }
  | { type: 'SKIP_ITEM' }
  | { type: 'PHASE_COMPLETE' }
  | { type: 'RESTART_TEST' }
  | { type: 'ERROR'; message: string }
  | { type: 'ITEMS_LOADED'; items: PlacementTestItem[] };

export const placementTestMachine = createMachine({
  types: {
    context: {} as PlacementTestContext,
    events: {} as PlacementTestEvent
  },

  id: 'placementTest',

  initial: 'idle',

  context: {
    learner_id: '',
    current_phase: 'screener',
    start_time: 0,
    current_item: null,
    current_item_index: 0,
    item_start_time: 0,
    screener_items: [],
    skill_items: [],
    confirmation_items: [],
    responses: [],
    adaptive_state: {
      estimated_level: 'B1',
      confidence: 0.5,
      items_attempted: 0,
      skill_scores: {
        grammar: 0.5,
        vocabulary: 0.5,
        reading: 0.5,
        listening: 0.5,
        speaking: 0.5,
        writing: 0.5
      }
    },
    final_level: null,
    final_confidence: 0,
    skill_breakdown: {},
    is_loading: false,
    error_message: null,
    time_remaining: 1500 // 25 minutes total
  },

  states: {
    idle: {
      on: {
        START_TEST: {
          target: 'loading_items',
          actions: assign({
            learner_id: ({ event }) => event.learner_id,
            start_time: () => Date.now(),
            current_phase: 'screener',
            is_loading: true
          })
        }
      }
    },

    loading_items: {
      entry: assign({
        is_loading: true,
        error_message: null
      }),

      invoke: {
        id: 'loadTestItems',
        src: 'loadTestItems',
        onDone: {
          target: 'screener_phase',
          actions: [
            assign({
              screener_items: ({ event }) => event.output.screener || [],
              skill_items: ({ event }) => event.output.skill || [],
              confirmation_items: ({ event }) => event.output.confirmation || [],
              is_loading: false
            }),
            'selectNextItem'
          ]
        },
        onError: {
          target: 'error',
          actions: assign({
            error_message: ({ event }) => {
              const error = event.error as Error | undefined;
              return error?.message || 'Failed to load test items';
            },
            is_loading: false
          })
        }
      }
    },

    screener_phase: {
      entry: assign({
        current_phase: 'screener',
        current_item_index: 0
      }),

      initial: 'presenting_item',

      states: {
        presenting_item: {
          entry: [
            'selectNextItem',
            assign({
              item_start_time: () => Date.now()
            })
          ],

          after: {
            300000: 'timeout' // 5 minute timeout per item
          },

          on: {
            SUBMIT_ANSWER: {
              target: 'processing_answer',
              actions: 'recordResponse'
            },
            SKIP_ITEM: {
              target: 'processing_answer',
              actions: 'recordSkippedResponse'
            }
          }
        },

        processing_answer: {
          entry: [
            'updateAdaptiveState',
            'incrementItemIndex'
          ],

          always: [
            {
              guard: 'shouldContinueScreener',
              target: 'presenting_item'
            },
            {
              target: '#placementTest.skill_assessment_phase',
              actions: 'prepareSkillAssessment'
            }
          ]
        },

        timeout: {
          entry: 'recordTimeoutResponse',
          always: {
            target: 'processing_answer'
          }
        }
      }
    },

    skill_assessment_phase: {
      entry: assign({
        current_phase: 'skill_assessment',
        current_item_index: 0
      }),

      initial: 'presenting_item',

      states: {
        presenting_item: {
          entry: [
            'selectNextSkillItem',
            assign({
              item_start_time: () => Date.now()
            })
          ],

          after: {
            300000: 'timeout'
          },

          on: {
            SUBMIT_ANSWER: {
              target: 'processing_answer',
              actions: 'recordResponse'
            },
            SKIP_ITEM: {
              target: 'processing_answer',
              actions: 'recordSkippedResponse'
            }
          }
        },

        processing_answer: {
          entry: [
            'updateAdaptiveState',
            'incrementItemIndex'
          ],

          always: [
            {
              guard: 'shouldContinueSkillAssessment',
              target: 'presenting_item'
            },
            {
              target: '#placementTest.confirmation_phase',
              actions: 'prepareConfirmation'
            }
          ]
        },

        timeout: {
          entry: 'recordTimeoutResponse',
          always: {
            target: 'processing_answer'
          }
        }
      }
    },

    confirmation_phase: {
      entry: assign({
        current_phase: 'confirmation',
        current_item_index: 0
      }),

      initial: 'presenting_item',

      states: {
        presenting_item: {
          entry: [
            'selectConfirmationItem',
            assign({
              item_start_time: () => Date.now()
            })
          ],

          after: {
            180000: 'timeout' // 3 minute timeout for confirmation items
          },

          on: {
            SUBMIT_ANSWER: {
              target: 'processing_answer',
              actions: 'recordResponse'
            },
            SKIP_ITEM: {
              target: 'processing_answer',
              actions: 'recordSkippedResponse'
            }
          }
        },

        processing_answer: {
          entry: [
            'updateAdaptiveState',
            'incrementItemIndex'
          ],

          always: [
            {
              guard: 'shouldContinueConfirmation',
              target: 'presenting_item'
            },
            {
              target: '#placementTest.calculating_results'
            }
          ]
        },

        timeout: {
          entry: 'recordTimeoutResponse',
          always: {
            target: 'processing_answer'
          }
        }
      }
    },

    calculating_results: {
      entry: assign({
        is_loading: true
      }),

      invoke: {
        id: 'calculateResults',
        src: 'calculateFinalResults',
        input: ({ context }) => context,
        onDone: {
          target: 'completed',
          actions: assign({
            final_level: ({ event }) => event.output.level,
            final_confidence: ({ event }) => event.output.confidence,
            skill_breakdown: ({ event }) => event.output.skill_breakdown,
            is_loading: false
          })
        },
        onError: {
          target: 'error',
          actions: assign({
            error_message: ({ event }) => {
              const error = event.error as Error | undefined;
              return error?.message || 'Failed to calculate results';
            },
            is_loading: false
          })
        }
      }
    },

    completed: {
      type: 'final',
      entry: 'saveResults'
    },

    error: {
      on: {
        RESTART_TEST: {
          target: 'idle',
          actions: 'resetContext'
        }
      }
    }
  }
}, {
  // Actions
  actions: {
    selectNextItem: assign({
      current_item: ({ context }) => {
        if (context.screener_items && context.screener_items.length > context.current_item_index) {
          return context.screener_items[context.current_item_index];
        }
        return null;
      }
    }),

    selectNextSkillItem: assign({
      current_item: ({ context }) => {
        // Use adaptive logic to select appropriate difficulty item
        const targetLevel = context.adaptive_state.estimated_level;
        const availableItems = context.skill_items.filter(item =>
          Math.abs(CEFREngine.levelToScore(item.level) - CEFREngine.levelToScore(targetLevel)) <= 0.2
        );

        if (availableItems.length > context.current_item_index) {
          return availableItems[context.current_item_index];
        }

        // Fallback to any remaining items
        if (context.skill_items.length > context.current_item_index) {
          return context.skill_items[context.current_item_index];
        }

        return null;
      }
    }),

    selectConfirmationItem: assign({
      current_item: ({ context }) => {
        // Select items at the estimated level for confirmation
        const targetLevel = context.adaptive_state.estimated_level;
        const confirmationItems = context.confirmation_items.filter(item => item.level === targetLevel);

        if (confirmationItems.length > context.current_item_index) {
          return confirmationItems[context.current_item_index];
        }

        return null;
      }
    }),

    recordResponse: assign({
      responses: ({ context, event }) => {
        if (!context.current_item || event.type !== 'SUBMIT_ANSWER') return context.responses;

        const response: PlacementResponse = {
          item_id: context.current_item.id,
          user_answer: event.answer,
          is_correct: event.answer === context.current_item.correct_answer,
          response_time: Date.now() - context.item_start_time,
          confidence: event.confidence || 0.5
        };

        return [...context.responses, response];
      }
    }),

    recordSkippedResponse: assign({
      responses: ({ context }) => {
        if (!context.current_item) return context.responses;

        const response: PlacementResponse = {
          item_id: context.current_item.id,
          user_answer: '',
          is_correct: false,
          response_time: Date.now() - context.item_start_time,
          confidence: 0
        };

        return [...context.responses, response];
      }
    }),

    recordTimeoutResponse: assign({
      responses: ({ context }) => {
        if (!context.current_item) return context.responses;

        const response: PlacementResponse = {
          item_id: context.current_item.id,
          user_answer: '',
          is_correct: false,
          response_time: 300000, // 5 minutes
          confidence: 0
        };

        return [...context.responses, response];
      }
    }),

    updateAdaptiveState: assign({
      adaptive_state: ({ context }) => {
        const lastResponse = context.responses[context.responses.length - 1];
        const newState = { ...context.adaptive_state };

        if (lastResponse && context.current_item) {
          newState.items_attempted++;

          // Update skill-specific score
          const skillArea = context.current_item.skill_area;
          const currentScore = newState.skill_scores[skillArea] || 0.5;
          const itemDifficulty = context.current_item.difficulty;
          const performance = lastResponse.is_correct ? 1.0 : 0.0;

          // Weighted update based on item difficulty and current confidence
          const weight = 0.3; // How much new evidence influences the score
          newState.skill_scores[skillArea] = currentScore * (1 - weight) + performance * weight;

          // Update overall estimated level
          const avgScore = Object.values(newState.skill_scores).reduce((sum, score) => sum + score, 0) /
                          Object.keys(newState.skill_scores).length;

          newState.estimated_level = CEFREngine.scoreToLevel(avgScore);

          // Update confidence based on consistency of responses
          const recentResponses = context.responses.slice(-5); // Last 5 responses
          const consistency = recentResponses.length > 0 ?
            recentResponses.filter(r => r.is_correct).length / recentResponses.length :
            0.5;

          newState.confidence = Math.min(0.95, 0.3 + (consistency * 0.4) + (newState.items_attempted * 0.02));
        }

        return newState;
      }
    }),

    incrementItemIndex: assign({
      current_item_index: ({ context }) => context.current_item_index + 1
    }),

    prepareSkillAssessment: assign({
      current_item_index: 0
    }),

    prepareConfirmation: assign({
      current_item_index: 0
    }),

    resetContext: assign({
      learner_id: '',
      current_phase: 'screener',
      start_time: 0,
      current_item: null,
      current_item_index: 0,
      item_start_time: 0,
      responses: [],
      adaptive_state: {
        estimated_level: 'B1',
        confidence: 0.5,
        items_attempted: 0,
        skill_scores: {
          grammar: 0.5,
          vocabulary: 0.5,
          reading: 0.5,
          listening: 0.5,
          speaking: 0.5,
          writing: 0.5
        }
      },
      final_level: null,
      final_confidence: 0,
      skill_breakdown: {},
      is_loading: false,
      error_message: null,
      time_remaining: 1500
    }),

    saveResults: ({ context }) => {
      // This would save results to the database
      console.log('Saving placement test results:', {
        learner_id: context.learner_id,
        final_level: context.final_level,
        confidence: context.final_confidence,
        skill_breakdown: context.skill_breakdown,
        total_responses: context.responses.length,
        duration_minutes: (Date.now() - context.start_time) / (1000 * 60)
      });
    }
  },

  // Guards
  guards: {
    shouldContinueScreener: ({ context }) => {
      // Continue screener until we have enough confidence or max items reached
      const maxScreenerItems = 8;
      const minConfidence = 0.7;

      return context.current_item_index < maxScreenerItems &&
             context.adaptive_state.confidence < minConfidence &&
             context.current_item_index < context.screener_items.length;
    },

    shouldContinueSkillAssessment: ({ context }) => {
      // Continue skill assessment until we've covered all skill areas adequately
      const maxSkillItems = 15;
      const minItemsPerSkill = 2;

      if (context.current_item_index >= maxSkillItems) return false;

      // Check if we have enough items for each skill area
      const skillCounts = { grammar: 0, vocabulary: 0, reading: 0, listening: 0, speaking: 0, writing: 0 };

      for (const response of context.responses) {
        const item = [...context.skill_items, ...context.screener_items]
          .find(item => item.id === response.item_id);
        if (item) {
          skillCounts[item.skill_area]++;
        }
      }

      // Continue if any skill area needs more items
      return Object.values(skillCounts).some(count => count < minItemsPerSkill) &&
             context.current_item_index < context.skill_items.length;
    },

    shouldContinueConfirmation: ({ context }) => {
      // Confirmation phase: 3-5 items at the estimated level
      const maxConfirmationItems = 5;
      const minConfirmationItems = 3;

      if (context.current_item_index < minConfirmationItems) return true;
      if (context.current_item_index >= maxConfirmationItems) return false;

      // Continue if confidence is still low
      return context.adaptive_state.confidence < 0.85 &&
             context.current_item_index < context.confirmation_items.length;
    }
  },

  // Actors (services)
  actors: {
    loadTestItems: fromPromise(async () => {
      // This would load items from the database
      // For now, return mock data structure
      return {
        screener: [] as PlacementTestItem[],
        skill: [] as PlacementTestItem[],
        confirmation: [] as PlacementTestItem[]
      };
    }),

    calculateFinalResults: fromPromise(async ({ input }: { input: PlacementTestContext }) => {
      // Calculate final CEFR assessment using the engine
      const skillScores = Object.entries(input.adaptive_state.skill_scores)
        .reduce((acc, [skill, score]) => {
          acc[skill as any] = {
            score,
            confidence: input.adaptive_state.confidence,
            evidence_count: input.responses.filter((r: PlacementResponse) => {
              const item = [...input.screener_items, ...input.skill_items, ...input.confirmation_items]
                .find(item => item.id === r.item_id);
              return item?.skill_area === skill;
            }).length
          };
          return acc;
        }, {} as any);

      const overallAssessment = CEFREngine.calculateOverallLevel(skillScores);

      return {
        level: overallAssessment.level,
        confidence: overallAssessment.confidence,
        skill_breakdown: overallAssessment.breakdown
      };
    })
  }
});