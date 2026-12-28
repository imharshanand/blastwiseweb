import { BlastInputError, requireNonNegative, requirePositive } from './errors';
import { chargePerHole, linearChargeDensity, rockMass, rockVolume } from './formulas';
import type { JsonObject, JsonReader } from './json';

/** Every parameter with the name used in messages. Lengths in metres. */
const names = {
  holeDiameterMm: 'Hole diameter',
  chargeDiameterMm: 'Explosive diameter',
  densityGcc: 'Explosive density',
  burden: 'Burden',
  spacing: 'Spacing',
  benchHeight: 'Bench height',
  subgrade: 'Subgrade',
  deck: 'Deck',
  stemming: 'Stemming',
  /** t/m³, the same number as g/cc. */
  rockDensity: 'Density of rock',
} as const;

export type BlastParameter = keyof typeof names;
export const blastParameterNames: Readonly<Record<BlastParameter, string>> = names;
export const blastParameterKeys = Object.keys(names) as BlastParameter[];

const mayBeZero: readonly BlastParameter[] = ['subgrade', 'deck', 'stemming'];

/** Geometry and explosive of one bench hole. Each value can be missing. */
export type BlastParameters = Readonly<Record<BlastParameter, number | null>>;

export const mapBlastParameters = <T>(value: (key: BlastParameter) => T) =>
  Object.fromEntries(blastParameterKeys.map((key) => [key, value(key)])) as Record<
    BlastParameter,
    T
  >;

const check = (key: BlastParameter, value: number) =>
  (mayBeZero.includes(key) ? requireNonNegative : requirePositive)(value, names[key]);

/** Checks each value on its own. Null when nothing is entered. */
export function checkBlastParameters(parameters: BlastParameters | null): BlastParameters | null {
  if (!parameters || blastParameterKeys.every((key) => parameters[key] === null)) return null;
  return mapBlastParameters((key) => {
    const value = parameters[key];
    return value === null ? null : check(key, value);
  });
}

export const blastParametersFromJson = (reader: JsonReader | null): BlastParameters | null =>
  reader && mapBlastParameters((key) => reader.optionalNumber(key));

export const blastParametersToJson = (parameters: BlastParameters): JsonObject => ({
  ...parameters,
});

/** A result, what is wrong with its inputs, or null while some are missing. */
export type BlastResult = { readonly value: number } | { readonly problem: string } | null;

export interface BlastParameterAnalysis {
  /** Drilled depth, m. */
  readonly holeDepth: BlastResult;
  /** Explosive per volume of rock, kg/m³. */
  readonly specificCharge: BlastResult;
  /** kg/m. */
  readonly linearDensity: BlastResult;
  /** Explosive per hole, kg. */
  readonly charge: BlastResult;
  /** Rock broken per hole, m³. */
  readonly volume: BlastResult;
  /** Rock broken per hole, t. */
  readonly mass: BlastResult;
}

/** Passes on what is wrong with either result, or null while one is missing. */
function ratio(top: BlastResult, bottom: BlastResult): BlastResult {
  if (top && 'problem' in top) return top;
  if (bottom && 'problem' in bottom) return bottom;
  return top && bottom && { value: top.value / bottom.value };
}

/**
 * Each result needs only its own inputs. Subgrade and deck count as 0 when
 * missing. NaN stands for an entry that cannot be read: results that depend on it
 * are withheld, because taking it as missing would give a wrong charge.
 */
export function analyseBlastParameters(parameters: BlastParameters): BlastParameterAnalysis {
  const all = { ...parameters, subgrade: parameters.subgrade ?? 0, deck: parameters.deck ?? 0 };
  const using = <K extends BlastParameter>(
    keys: readonly K[],
    compute: (values: Record<K, number>) => number,
  ): BlastResult => {
    if (keys.some((key) => all[key] === null || Number.isNaN(all[key]))) return null;
    const values = all as Record<K, number>;
    try {
      for (const key of keys) check(key, values[key]);
      return { value: compute(values) };
    } catch (error) {
      if (error instanceof BlastInputError) return { problem: error.message };
      throw error;
    }
  };

  const explosive = ['chargeDiameterMm', 'densityGcc'] as const;
  const block = ['burden', 'spacing', 'benchHeight'] as const;
  const depth = ['benchHeight', 'subgrade'] as const;
  const uncharged = ['deck', 'stemming'] as const;
  const volumeOf = (v: Record<(typeof block)[number], number>) =>
    rockVolume({ length: v.burden, width: v.spacing, height: v.benchHeight });

  // The charge is known without a hole diameter, but must fit one that is entered.
  const { holeDiameterMm } = parameters;
  const linearDensity = using(explosive, (v) => {
    if (holeDiameterMm !== null) {
      check('holeDiameterMm', holeDiameterMm);
      if (v.chargeDiameterMm > holeDiameterMm) {
        throw new BlastInputError('Explosive diameter cannot be larger than the hole diameter.');
      }
    }
    return linearChargeDensity(v);
  });
  const fitting = Number.isNaN(holeDiameterMm) ? null : linearDensity;
  const charge =
    fitting && 'value' in fitting
      ? using([...depth, ...uncharged], (v) =>
          chargePerHole({ ...v, linearDensity: fitting.value }),
        )
      : fitting;
  const volume = using(block, volumeOf);
  return {
    holeDepth: using(depth, (v) => v.benchHeight + v.subgrade),
    specificCharge: ratio(charge, volume),
    linearDensity: fitting,
    charge,
    volume,
    mass: using([...block, 'rockDensity'], (v) =>
      rockMass({ volume: volumeOf(v), densityTm3: v.rockDensity }),
    ),
  };
}
