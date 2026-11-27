export function isValidWikidataId(value) {
  return typeof value === 'string' && /^Q[1-9]\d*$/u.test(value);
}
