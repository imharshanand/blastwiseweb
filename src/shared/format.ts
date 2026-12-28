/** '1 hole', '2 holes'. */
export const counted = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Up to three decimals, without trailing zeros. */
export const trimmed = (value: number) => value.toFixed(3).replace(/\.?0+$/, '');

export const metres = (value: number) => `${value.toFixed(2)} m`;
export const kilograms = (value: number) => `${trimmed(value)} kg`;

/** Every digit of a typed number. */
export const exact = (value: number) => String(value);

/** Local date and time as `2026-12-28 16:05:09`. */
export function timestamp(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ` +
    `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`
  );
}
