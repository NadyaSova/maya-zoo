// Число с существительным по-русски.

/** plural(5, 'зверёк', 'зверька', 'зверьков') → «5 зверьков»; 1 → «1 зверёк»; 3 → «3 зверька»; 11 → «11 зверьков». */
export function plural(n: number, one: string, few: string, many: string): string {
  const d10 = n % 10;
  const d100 = n % 100;
  const word = d10 === 1 && d100 !== 11 ? one : d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14) ? few : many;
  return `${n} ${word}`;
}
