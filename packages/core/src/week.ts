// Weekly leaderboard periods (Monday start), as in the prototype.
// TODO(M2): the server decides the week in store time; this local-time version is for the client UI only.

const pad = (n: number) => String(n).padStart(2, '0');

export const dateKey = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function weekStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

export const weekKey = (d: Date): string => dateKey(weekStart(d));
