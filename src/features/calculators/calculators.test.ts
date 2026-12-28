import { expect, test } from 'vitest';

import { calculators, formatResult } from './calculators';

const run = (id: string, values: Record<string, number>) =>
  calculators
    .find((calculator) => calculator.id === id)!
    .compute(values)
    .map((output) => `${formatResult(output.value)} ${output.unit}`);

test('the worked example in docs/ENGINEERING.md', () => {
  const values = {
    holeDiameterMm: 115,
    chargeDiameterMm: 100,
    densityGcc: 1,
    burden: 3,
    spacing: 4,
    benchHeight: 10,
    subgrade: 1,
    deck: 0,
    stemming: 3,
  };
  expect(run('design-parameters', values)).toEqual([
    '11 m',
    '62.8319 kg',
    '120 m³',
    '0.5236 kg/m³',
  ]);
});

test('single-result calculators', () => {
  expect(run('rock-volume', { length: 10, width: 4, height: 2.5 })).toEqual(['100 m³']);
  expect(run('linear-charge-density', { chargeDiameterMm: 100, densityGcc: 1 })).toEqual([
    '7.854 kg/m',
  ]);
  // D ÷ √Q = 100 ÷ 10 = 10, so V = 1000 × 10⁻² = 10.
  expect(run('vibration', { k: 1000, b: 2, distance: 100, chargePerDelay: 100 })).toEqual([
    '10 mm/s',
  ]);
});

test('small results never show as 0', () => {
  expect(formatResult(0.00001234)).toBe('0.0000123');
});
