import { expect, it } from 'vitest';
import { currentMode, delayMs } from './behaviour.ts';

it('is over twice as slow at once in slow mode, then keeps climbing', () => {
  expect(delayMs(200, 'ok', 60, 0)).toBe(200);
  expect(delayMs(200, 'slow', 0, 0)).toBe(450);
  expect(delayMs(200, 'slow', 60, 0)).toBe(510);
});

it('fixes itself after 10 minutes', () => {
  expect(currentMode('down', 599)).toBe('down');
  expect(currentMode('down', 601)).toBe('ok');
});
