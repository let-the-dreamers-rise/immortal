/** "1 day", "2 days": counts read naturally at one. */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * A date nobody can misread: "21 Dec 2026" or "Dec 21, 2026" by locale,
 * never "12/21/2026", which reads as nonsense outside the US.
 */
export function shortDate(value: string | number | Date): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
