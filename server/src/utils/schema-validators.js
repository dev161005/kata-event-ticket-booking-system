export function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}
