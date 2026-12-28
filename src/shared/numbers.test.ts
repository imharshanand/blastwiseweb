import { expect, test } from 'vitest';

import { exact, trimmed } from './format';
import { parseNumber, parseWhole, withDecimalPoint } from './numbers';

test.each([
  ['12', 12],
  ['1.15', 1.15],
  ['.5', 0.5],
  ['5.', 5],
  [' 7 ', 7],
])('reads %j', (text, value) => {
  expect(parseNumber(text)).toBe(value);
});

test.each(['', '.', '-5', '1e5', '1.2.3', '12 mm', '0x10', 'Infinity'])('rejects %j', (text) => {
  expect(parseNumber(text)).toBeNull();
});

test('whole numbers reject decimals and signs', () => {
  expect(parseWhole('17')).toBe(17);
  expect(['1.5', '-1', '', '1e3'].map(parseWhole)).toEqual([null, null, null, null]);
});

test('commas become decimal points', () => {
  expect(withDecimalPoint('1,15')).toBe('1.15');
});

test('formats without trailing zeros', () => {
  expect([2, 2.5, 0.125, 100].map(trimmed)).toEqual(['2', '2.5', '0.125', '100']);
  expect(exact(0.6)).toBe('0.6');
});
