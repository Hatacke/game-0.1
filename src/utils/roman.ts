const ROMAN_NUMERALS: ReadonlyArray<readonly [number, string]> = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/**
 * Переводит целое положительное число в римскую запись:
 * 1 -> I, 4 -> IV, 9 -> IX, 40 -> XL, 50 -> L и т.д.
 */
export function toRoman(num: number): string {
  const n = Math.floor(num);
  if (!Number.isFinite(n) || n <= 0) return 'I';
  let remaining = n;
  let result = '';
  for (const [value, symbol] of ROMAN_NUMERALS) {
    while (remaining >= value) {
      result += symbol;
      remaining -= value;
    }
  }
  return result;
}
