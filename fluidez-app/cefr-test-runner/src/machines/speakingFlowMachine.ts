import { createMachine } from 'xstate';

export const speakingFlowMachine = createMachine({
  id: 'speakingFlow',
  initial: 'idle',
  states: {
    idle: {
      on: {
        START: 'running'
      }
    },
    running: {
      on: {
        STOP: 'idle'
      }
    }
  }
});