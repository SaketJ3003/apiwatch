export type LogGroup = { example: string; count: number };

const LOOKS_LIKE_ERROR = /error|fail|exception|fatal|panic|timed? ?out|refused|denied|unavailable|exhausted|exceeded|expired|too many|\b5\d\d\b/i;
const MAX_LENGTH = 200;

export const splitLines = (text: string) => text.split(/\r?\n/).filter((line) => line.trim() !== '');

/** Groups error lines that differ only in their numbers or ids, most common first. */
export function groupErrorLines(text: string): LogGroup[] {
  const groups = new Map<string, LogGroup>();
  for (const line of splitLines(text).filter((line) => LOOKS_LIKE_ERROR.test(line))) {
    const message = line.trim().replace(/^\[?\d{4}-\d\d-\d\d[T ][\d:.,]+(?:Z|[+-]\d\d:?\d\d)?\]?\s*/, '');
    const pattern = message.replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, '#').replace(/\d+/g, '#');
    const group = groups.get(pattern) ?? { example: message.slice(0, MAX_LENGTH), count: 0 };
    group.count++;
    groups.set(pattern, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}
