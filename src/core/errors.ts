/**
 * Thrown when inputs cannot describe a physically valid blast.
 * The message is written for end users.
 */
export class BlastInputError extends Error {
  override readonly name = 'BlastInputError';
}

/** Returns `value` if it is finite and above zero, otherwise throws. */
export function requirePositive(value: number, name: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new BlastInputError(`${name} must be greater than 0.`);
  }
  return value;
}

/** Returns `value` if it is finite and not negative, otherwise throws. */
export function requireNonNegative(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new BlastInputError(`${name} cannot be negative.`);
  }
  return value;
}
