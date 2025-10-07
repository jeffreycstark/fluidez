import { createMachine, assign } from 'xstate';

interface SpeakingFlowContext {
  pauseRatio?: number;
  attemptId?: string;
  recordings: Array<{
    stage: string;
    pauseRatio: number;
    storageKey: string;
  }>;
}

type SpeakingFlowEvent =
  | { type: 'START' }
  | { type: 'BEGIN_RECORDING' }
  | { type: 'RECORDING_COMPLETE'; pauseRatio: number; storageKey: string }
  | { type: 'CONTINUE' }
  | { type: 'RETRY' }
  | { type: 'SKIP' }
  | { type: 'FINISH' };

export const speakingFlowMachine = createMachine({
  id: 'speakingFlow',
  types: {} as {
    context: SpeakingFlowContext;
    events: SpeakingFlowEvent;
  },
  initial: 'idle',
  context: {
    pauseRatio: undefined,
    attemptId: undefined,
    recordings: []
  },
  states: {
    idle: {
      on: {
        START: 'intro'
      }
    },

    intro: {
      // Introduction screen explaining the flow
      on: {
        BEGIN_RECORDING: 'spk20'
      }
    },

    spk20: {
      // 20-second initial speaking test
      on: {
        RECORDING_COMPLETE: {
          target: 'branch',
          actions: assign(({ context, event }) => ({
            pauseRatio: event.pauseRatio,
            recordings: [
              ...context.recordings,
              {
                stage: 'spk20',
                pauseRatio: event.pauseRatio,
                storageKey: event.storageKey
              }
            ]
          }))
        }
      }
    },

    branch: {
      // Decision point based on pause ratio
      always: [
        {
          target: 'pauseCoach1',
          guard: ({ context }: { context: SpeakingFlowContext }) => (context.pauseRatio ?? 0) > 0.35
        },
        {
          target: 'spk60_1',
          guard: ({ context }: { context: SpeakingFlowContext }) => (context.pauseRatio ?? 0) <= 0.35
        }
      ]
    },

    pauseCoach1: {
      // First pause coaching exercise
      on: {
        CONTINUE: 'pauseCoach2',
        SKIP: 'spk60_1'
      }
    },

    pauseCoach2: {
      // Second pause coaching exercise
      on: {
        CONTINUE: 'pauseCoach3',
        SKIP: 'spk60_1'
      }
    },

    pauseCoach3: {
      // Third pause coaching exercise
      on: {
        RECORDING_COMPLETE: {
          target: 'spk60_1',
          actions: assign(({ context, event }) => ({
            recordings: [
              ...context.recordings,
              {
                stage: 'pauseCoach3',
                pauseRatio: event.pauseRatio,
                storageKey: event.storageKey
              }
            ]
          }))
        }
      }
    },

    spk60_1: {
      // First 60-second speaking exercise
      on: {
        RECORDING_COMPLETE: {
          target: 'spk60_2',
          actions: assign(({ context, event }) => ({
            recordings: [
              ...context.recordings,
              {
                stage: 'spk60_1',
                pauseRatio: event.pauseRatio,
                storageKey: event.storageKey
              }
            ]
          }))
        },
        RETRY: 'spk60_1'
      }
    },

    spk60_2: {
      // Second 60-second speaking exercise
      on: {
        RECORDING_COMPLETE: {
          target: 'spk60_3',
          actions: assign(({ context, event }) => ({
            recordings: [
              ...context.recordings,
              {
                stage: 'spk60_2',
                pauseRatio: event.pauseRatio,
                storageKey: event.storageKey
              }
            ]
          }))
        },
        RETRY: 'spk60_2'
      }
    },

    spk60_3: {
      // Third 60-second speaking exercise
      on: {
        RECORDING_COMPLETE: {
          target: 'summary',
          actions: assign(({ context, event }) => ({
            recordings: [
              ...context.recordings,
              {
                stage: 'spk60_3',
                pauseRatio: event.pauseRatio,
                storageKey: event.storageKey
              }
            ]
          }))
        },
        RETRY: 'spk60_3'
      }
    },

    summary: {
      // Summary screen showing all results
      on: {
        FINISH: 'done'
      }
    },

    done: {
      type: 'final'
    }
  }
});