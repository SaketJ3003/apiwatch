export type Mode = 'ok' | 'slow' | 'down';

export const isMode = (value: string): value is Mode => ['ok', 'slow', 'down'].includes(value);

/** The usual response time of each pretend API, in milliseconds. */
export const usualMs: Record<string, number> = {
  '/payments': 200,
  '/orders': 180,
  '/login': 135,
  '/search': 205,
  '/email': 90,
  '/images': 60,
};

/** Only this one listens to the demo buttons. */
export const CONTROLLED_PATH = '/payments';

const RESET_AFTER_SECONDS = 10 * 60;

/** The mode goes back to "ok" by itself, so one visitor can't leave the demo broken for the next. */
export function currentMode(mode: Mode, secondsSinceChange: number): Mode {
  return secondsSinceChange > RESET_AFTER_SECONDS ? 'ok' : mode;
}

/** How long to wait before replying. `noise` is from -1 to 1. */
export function delayMs(usual: number, mode: Mode, secondsSinceChange: number, noise: number): number {
  // Slow mode jumps to over double, then climbs 1 ms every second. That gives the forecast a line to follow.
  const base = mode === 'slow' ? usual * 2.25 + secondsSinceChange : usual;
  return Math.round(base + noise * usual * 0.05);
}
