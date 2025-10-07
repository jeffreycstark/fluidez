/**
 * Custom test matchers and utilities
 */

import { expect } from 'vitest';

interface CustomMatchers<R = unknown> {
  toBeBetween(min: number, max: number): R;
  toBeOneOf(values: unknown[]): R;
}

declare module 'vitest' {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  interface Assertion<T = any> extends CustomMatchers<T> {}
  interface AsymmetricMatchersContaining extends CustomMatchers {}
}

// Custom matchers for better test readability
expect.extend({
  toBeBetween(received: number, min: number, max: number): { pass: boolean; message: () => string } {
    const pass = received >= min && received <= max;
    return {
      message: () => `expected ${received} to be between ${min} and ${max}`,
      pass
    };
  },
  toBeOneOf(received: unknown, values: unknown[]): { pass: boolean; message: () => string } {
    const pass = values.includes(received);
    return {
      message: () => `expected ${received} to be one of ${values.join(', ')}`,
      pass
    };
  }
});
