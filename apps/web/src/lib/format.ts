/** "45 sec", "7 min", "2 h 5 min" or "3 days". */
export function duration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
}

/** Time since a date from the API, such as "12 sec". */
export const since = (date: string, now = Date.now()) => duration(now - Date.parse(date));

export const percent = (value: number | null) => (value === null ? 'No data' : `${value}%`);

// These use the viewer's own time zone and language.
export const clock = (date: string | number) =>
  new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

export const day = (date: string | number) => new Date(date).toLocaleDateString([], { day: 'numeric', month: 'short' });

export const dayAndTime = (date: string | number) => `${day(date)}, ${clock(date)}`;
