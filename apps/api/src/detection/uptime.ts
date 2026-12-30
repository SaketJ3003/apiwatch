/** Uptime in percent with two decimals, or null when there were no checks. */
export function uptimePercent(okChecks: number, totalChecks: number): number | null {
  if (totalChecks === 0) return null;
  // Round down, so that one failure in a long period never shows as 100%.
  return Math.floor((okChecks * 10_000) / totalChecks) / 100;
}
