/**
 * Компактное форматирование больших числовых рекордов (>= 1 000 000):
 * 34 493 512 -> "34.49M", 1 250 000 000 -> "1.25B", 950 420 -> "950 420".
 */
export function formatCompactScore(value: number): string {
  const n = Math.floor(Number.isFinite(value) ? value : 0);
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) {
    return `${(n / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B`;
  }
  if (abs >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  }
  return n.toLocaleString('ru-RU');
}
