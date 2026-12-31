/**
 * Возвращает арабскую запись целого положительного числа (имя функции сохранено
 * для обратной совместимости импортов, чтобы номера секторов/уровней были единообразными).
 */
export function toRoman(num: number): string {
  const n = Math.floor(num);
  if (!Number.isFinite(n) || n <= 0) return '1';
  return String(n);
}
