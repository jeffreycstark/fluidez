import { createMachine, assign } from 'xstate';
import { NLPMetrics } from '../lib/realtimeSubscription';
import { evaluateRules, getTopRule, generateAdaptiveItems, AdaptiveItem } from '../lib/adaptiveRules';

interface AdaptiveSpeakingContext {
  attemptId?: string;
  pauseRatio?: number;
  nlpMetrics?: NLPMetrics;
  adaptiveItems: AdaptiveItem[];
  currentItemIndex: number;
  recordings: Array<{
    stage: string;
    pauseRatio?: number;
    storageKey?: string;
    transcript?: string;
  }>;
  triggeredRules: string[];
}

type AdaptiveSpeakingEvent =
  | { type: 'START'; attemptId: string }
  | { type: 'BEGIN_RECORDING' }
  | { type: 'RECORDING_COMPLETE'; pauseRatio: number; storageKey: string; transcript?: string }
  | { type: 'NLP_METRICS_RECEIVED'; metrics: NLPMetrics }
  | { type: 'TRIGGER_SYNONYM_NUDGE'; payload?: any }
  | { type: 'TRIGGER_GOOD_SYNONYMS'; payload?: any }
  | { type: 'TRIGGER_FLUENCY_PRACTICE'; payload?: any }
  | { type: 'COMPLETE_ADAPTIVE_ITEM' }
  | { type: 'SKIP_ADAPTIVE_ITEM' }
  | { type: 'CONTINUE' }
  | { type: 'FINISH' };

export const adaptiveSpeakingMachine = createMachine<AdaptiveSpeakingContext, AdaptiveSpeakingEvent>({
  id: 'adaptiveSpeaking',
  initial: 'idle',
  context: {
    adaptiveItems: [],
    currentItemIndex: 0,
    recordings: [],
    triggeredRules: []
  },
  states: {
    idle: {
      on: {
        START: {
          target: 'intro',
          actions: assign({
            attemptId: (_, event) => event.attemptId
          })
        }
      }
    },

    intro: {
      on: {
        BEGIN_RECORDING: 'initialRecording'
      }
    },

    initialRecording: {
      on: {
        RECORDING_COMPLETE: {
          target: 'processingMetrics',
          actions: assign({
            pauseRatio: (_, event) => event.pauseRatio,
            recordings: (context, event) => [
              ...context.recordings,
              {
                stage: 'initial',
                pauseRatio: event.pauseRatio,
                storageKey: event.storageKey,
                transcript: event.transcript
              }
            ]
          })
        }
      }
    },

    processingMetrics: {
      // Wait for NLP metrics from Realtime subscription
      on: {
        NLP_METRICS_RECEIVED: {
          target: 'evaluatingRules',
          actions: assign({
            nlpMetrics: (_, event) => event.metrics
          })
        }
      },
      after: {
        5000: 'evaluatingRules' // Timeout if no metrics received
      }
    },

    evaluatingRules: {
      entry: assign((context) => {
        if (!context.nlpMetrics) {
          return { adaptiveItems: [] };
        }

        // Evaluate adaptive rules
        const triggeredRules = evaluateRules(context.nlpMetrics, context);
        const items = generateAdaptiveItems(
          context.nlpMetrics,
          context.nlpMetrics.repeated_words
        );

        return {
          triggeredRules: triggeredRules.map(r => r.id),
          adaptiveItems: items,
          currentItemIndex: 0
        };
      }),
      always: [
        {
          target: 'synonymNudge',
          cond: (context) => {
            // Check if "good" was repeated 3+ times
            const goodCount = context.nlpMetrics?.word_frequency?.['good'] || 0;
            return goodCount >= 3;
          }
        },
        {
          target: 'adaptiveItem',
          cond: (context) => context.adaptiveItems.length > 0
        },
        {
          target: 'mainPractice'
        }
      ]
    },

    synonymNudge: {
      // Special state for synonym nudge when "good" is repeated
      on: {
        COMPLETE_ADAPTIVE_ITEM: 'checkMoreItems',
        SKIP_ADAPTIVE_ITEM: 'checkMoreItems'
      }
    },

    adaptiveItem: {
      // Generic adaptive item presentation
      on: {
        COMPLETE_ADAPTIVE_ITEM: {
          target: 'checkMoreItems',
          actions: assign({
            currentItemIndex: (context) => context.currentItemIndex + 1
          })
        },
        SKIP_ADAPTIVE_ITEM: {
          target: 'checkMoreItems',
          actions: assign({
            currentItemIndex: (context) => context.currentItemIndex + 1
          })
        }
      }
    },

    checkMoreItems: {
      always: [
        {
          target: 'adaptiveItem',
          cond: (context) => context.currentItemIndex < context.adaptiveItems.length
        },
        {
          target: 'mainPractice'
        }
      ]
    },

    mainPractice: {
      on: {
        RECORDING_COMPLETE: {
          target: 'secondProcessing',
          actions: assign({
            recordings: (context, event) => [
              ...context.recordings,
              {
                stage: 'main',
                pauseRatio: event.pauseRatio,
                storageKey: event.storageKey,
                transcript: event.transcript
              }
            ]
          })
        }
      }
    },

    secondProcessing: {
      // Process metrics from main practice
      on: {
        NLP_METRICS_RECEIVED: {
          target: 'evaluatingProgress',
          actions: assign({
            nlpMetrics: (_, event) => event.metrics
          })
        }
      },
      after: {
        5000: 'evaluatingProgress'
      }
    },

    evaluatingProgress: {
      // Check if user improved after adaptive intervention
      entry: assign((context) => {
        if (!context.nlpMetrics) {
          return {};
        }

        // Compare metrics before and after intervention
        const improved = context.recordings.length >= 2 &&
          context.recordings[0].pauseRatio &&
          context.recordings[1].pauseRatio &&
          context.recordings[1].pauseRatio < context.recordings[0].pauseRatio;

        return {
          improvement: improved
        };
      }),
      always: 'summary'
    },

    summary: {
      on: {
        FINISH: 'done'
      }
    },

    done: {
      type: 'final'
    }
  },

  on: {
    // Global event handlers for adaptive triggers
    TRIGGER_SYNONYM_NUDGE: {
      target: '.synonymNudge',
      actions: assign((context, event) => ({
        adaptiveItems: [
          ...context.adaptiveItems,
          {
            id: 'synonym_nudge_triggered',
            type: 'synonym_nudge' as const,
            content: event.payload,
            reason: event.payload?.reason || 'Vocabulary variety needed'
          }
        ]
      }))
    },

    TRIGGER_GOOD_SYNONYMS: {
      target: '.synonymNudge',
      actions: assign((context, event) => ({
        adaptiveItems: [
          {
            id: 'good_synonyms',
            type: 'synonym_nudge' as const,
            content: {
              title: 'Synonym Alert!',
              message: 'You said "good" multiple times. Try these alternatives:',
              targetWord: 'good',
              suggestions: ['excellent', 'great', 'wonderful', 'fantastic', 'superb', 'outstanding']
            },
            reason: event.payload?.reason || 'Repeated use of "good"'
          }
        ],
        currentItemIndex: 0
      }))
    }
  }
});