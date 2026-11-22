export type RandomSource = () => number;
export function randomIndex(length: number, random: RandomSource = Math.random): number {
  if (!Number.isInteger(length) || length <= 0) throw new RangeError('Length must be a positive integer.');
  return Math.min(length - 1, Math.floor(Math.max(0, random()) * length));
}
export function pickRandom<T>(items: readonly T[], random: RandomSource = Math.random): T {
  const value = items[randomIndex(items.length, random)];
  if (value === undefined) throw new RangeError('Cannot pick from an empty collection.');
  return value;
}
export function shuffle<T>(items: readonly T[], random: RandomSource = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = randomIndex(index + 1, random);
    [result[index], result[target]] = [result[target] as T, result[index] as T];
  }
  return result;
}
