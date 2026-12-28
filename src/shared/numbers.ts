/**
 * Reading typed numbers. Anything unexpected, such as a minus sign, an exponent
 * or a unit, makes the whole text invalid. Dropping the odd character instead
 * would silently turn '1e5' into 15.
 */
export function parseNumber(text: string): number | null {
  const value = text.trim();
  return /^(\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : null;
}

export function parseWhole(text: string): number | null {
  const value = text.trim();
  return /^\d{1,9}$/.test(value) ? Number(value) : null;
}

/** Some regional keypads only offer a comma. Converted where the user can see it. */
export const withDecimalPoint = (text: string) => text.replaceAll(',', '.');
