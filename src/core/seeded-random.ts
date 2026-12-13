/** Create a repeatable random source so a restored Mafia match keeps its role assignment. */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRandomSeed(): number {
  const value = Math.floor(Math.random() * 4294967296);
  return Number.isSafeInteger(value) ? value : 1;
}
