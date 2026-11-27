export function isValidWikidataId(value) {
  return typeof value === 'string' && /^Q\d+$/u.test(value);
}
