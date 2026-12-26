import { expect, test } from 'bun:test';

// Fails on purpose, to see whether the merge protection holds. Never merge this.
test('the merge protection stops this pull request', () => {
  expect('failing').toBe('passing');
});
