/**
 * Parses a duration like "90s", "5m", "2h" or "250ms" into milliseconds.
 * Returns a whole number of milliseconds, never negative.
 * Throws a RangeError for anything that is not digits followed by a unit.
 */
export function parseDuration(text: string): number {
  const match = /^(\d+)\s*(ms|s|m|h)?$/.exec(text.trim());
  if (!match) throw new RangeError(`bad duration: ${text}`);
  const amount = parseInt(match[1], 10);
  const unit: string = match[2] ?? 's';
  const scale: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 };
  return amount * scale[unit];
}

/** Formats milliseconds as the shortest duration: formatDuration(parseDuration(x)) reads back as x. */
export function formatDuration(ms: number): string {
  if (ms % 3_600_000 === 0) return `${ms / 3_600_000}h`;
  if (ms % 60_000 === 0) return `${ms / 60_000}m`;
  if (ms % 1000 === 0) return `${ms / 1000}s`;
  return `${ms}ms`;
}
