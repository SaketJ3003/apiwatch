/** The middle value. One very slow check barely moves it, unlike an average. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2;
}

export type Point = { x: number; y: number };

/**
 * Finds the straight line closest to the points (least squares).
 * rSquared says how well it fits: 1 is perfect and 0 means no pattern.
 */
export function fitLine(points: Point[]): { slope: number; intercept: number; rSquared: number } | null {
  const count = points.length;
  if (count < 2) return null;

  const meanX = points.reduce((sum, { x }) => sum + x, 0) / count;
  const meanY = points.reduce((sum, { y }) => sum + y, 0) / count;
  const spreadX = points.reduce((sum, { x }) => sum + (x - meanX) ** 2, 0);
  const spreadY = points.reduce((sum, { y }) => sum + (y - meanY) ** 2, 0);
  const together = points.reduce((sum, { x, y }) => sum + (x - meanX) * (y - meanY), 0);
  if (spreadX === 0 || spreadY === 0) return null;

  const slope = together / spreadX;
  return { slope, intercept: meanY - slope * meanX, rSquared: together ** 2 / (spreadX * spreadY) };
}
