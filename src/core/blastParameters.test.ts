import { expect, test } from 'vitest';

import {
  analyseBlastParameters,
  blastParameterKeys,
  designHole,
  mapBlastParameters,
  type BlastParameters,
} from '.';

const parameters = (values: Partial<BlastParameters>) =>
  analyseBlastParameters({ ...mapBlastParameters(() => null), ...values });

const full = {
  holeDiameterMm: 115,
  chargeDiameterMm: 100,
  densityGcc: 1.2,
  burden: 3,
  spacing: 4,
  benchHeight: 10,
  subgrade: 1,
  deck: 0.5,
  stemming: 2.5,
  rockDensity: 2.5,
};

test('results describe the same hole', () => {
  const linear = (Math.PI / 4) * 12; // 100 mm at 1.2 g/cc
  const result = parameters(full);
  const near = (value: number) => ({ value: expect.closeTo(value, 9) as number });
  expect(result).toEqual({
    holeDepth: near(11),
    linearDensity: near(linear),
    charge: near(8 * linear),
    volume: near(120),
    mass: near(300),
    specificCharge: near((8 * linear) / 120),
  });
});

test('each result waits only for its own inputs', () => {
  expect(Object.values(parameters({}))).toEqual(Array(6).fill(null));
  const result = parameters({ burden: 3, spacing: 4, benchHeight: 10 });
  expect(result.volume).toEqual({ value: 120 });
  expect(result.holeDepth).toEqual({ value: 10 });
  expect(result.charge).toBeNull();
  expect(result.mass).toBeNull();
  expect(blastParameterKeys).toHaveLength(10);
});

test('values that do not fit together are explained', () => {
  expect(parameters({ ...full, stemming: 20 }).charge).toEqual({
    problem: 'Stemming plus deck must be shorter than the hole depth.',
  });
  expect(parameters({ ...full, chargeDiameterMm: 120 }).charge).toEqual({
    problem: 'Explosive diameter cannot be larger than the hole diameter.',
  });
  expect(parameters({ ...full, rockDensity: 2700 }).mass).toEqual({
    problem: 'Density of rock is too high. Enter it in t/m³, for example 2.7.',
  });
});

test('the specific charge matches the calculator and needs no hole diameter', () => {
  const { specificCharge } = designHole(full);
  const near = { value: expect.closeTo(specificCharge, 12) as number };
  expect(parameters(full).specificCharge).toEqual(near);
  expect(parameters({ ...full, holeDiameterMm: null }).specificCharge).toEqual(near);
  expect(parameters({ ...full, burden: null }).specificCharge).toBeNull();
  expect(parameters({ ...full, burden: 0 }).specificCharge).toEqual({
    problem: 'Burden must be greater than 0.',
  });
});

test('an unreadable entry withholds what depends on it, and is never taken as 0', () => {
  for (const key of ['subgrade', 'deck', 'stemming', 'holeDiameterMm'] as const) {
    const result = parameters({ ...full, [key]: NaN });
    expect(result.charge, key).toBeNull();
    expect(result.specificCharge, key).toBeNull();
    expect(result.volume, key).toEqual({ value: 120 });
  }
  expect(parameters({ ...full, subgrade: NaN }).holeDepth).toBeNull();
});

test('a zero is reported under the name of its own field', () => {
  const problem = (name: string) => ({ problem: `${name} must be greater than 0.` });
  expect(parameters({ ...full, burden: 0 }).volume).toEqual(problem('Burden'));
  expect(parameters({ ...full, spacing: 0 }).mass).toEqual(problem('Spacing'));
  expect(parameters({ ...full, benchHeight: 0 }).holeDepth).toEqual(problem('Bench height'));
  expect(parameters({ ...full, holeDiameterMm: 0 }).charge).toEqual(problem('Hole diameter'));
});
