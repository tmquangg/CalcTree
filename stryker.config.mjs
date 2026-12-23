export default {
  mutate: ['src/core/expression/evaluation.ts'],
  testRunner: 'tap',
  reporters: ['clear-text', 'progress', 'html', 'json'],
  coverageAnalysis: 'off',
  tap: {
    testFiles: ['tests/core.test.cjs'],
  },
  concurrency: 2,
};
