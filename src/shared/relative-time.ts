const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export function formatRelativeTime(input: string | undefined, now = Date.now()): string {
  if (!input) {
    return "--";
  }

  const timestamp = Date.parse(input);
  if (Number.isNaN(timestamp)) {
    return "--";
  }

  const delta = Math.max(0, now - timestamp);
  if (delta < MINUTE) {
    return `${Math.max(1, Math.floor(delta / SECOND))}s`;
  }
  if (delta < HOUR) {
    return `${Math.floor(delta / MINUTE)}m`;
  }
  if (delta < DAY) {
    return `${Math.floor(delta / HOUR)}h`;
  }
  if (delta < WEEK) {
    return `${Math.floor(delta / DAY)}d`;
  }
  return `${Math.floor(delta / WEEK)}w`;
}
