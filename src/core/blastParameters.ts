import { BlastInputError, requireNonNegative, requirePositive } from './errors';
import { chargePerHole, designHole, linearChargeDensity, rockMass, rockVolume } from './formulas';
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

/** Checks each value on its own. Null when nothing is entered. */
export function checkBlastParameters(parameters: BlastParameters | null): BlastParameters | null {
  if (!parameters || blastParameterKeys.every((key) => parameters[key] === null)) return null;
  return mapBlastParameters((key) => {
    const value = parameters[key];
    if (value === null) return null;
    return (mayBeZero.includes(key) ? requireNonNegative : requirePositive)(value, names[key]);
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
  /** kg/m³. */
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

/** Each result needs only its own inputs. Subgrade and deck count as 0 when missing. */
export function analyseBlastParameters(parameters: BlastParameters): BlastParameterAnalysis {
  const all = { ...parameters, subgrade: parameters.subgrade ?? 0, deck: parameters.deck ?? 0 };
  const using = <K extends BlastParameter>(
    keys: readonly K[],
    compute: (values: Record<K | 'subgrade' | 'deck', number>) => number,
  ): BlastResult => {
    if (keys.some((key) => all[key] === null)) return null;
    try {
      return { value: compute(all as Record<K | 'subgrade' | 'deck', number>) };
    } catch (error) {
      if (error instanceof BlastInputError) return { problem: error.message };
      throw error;
    }
  };

  const explosive = ['chargeDiameterMm', 'densityGcc'] as const;
  const block = ['burden', 'spacing', 'benchHeight'] as const;
  const hole = ['holeDiameterMm', ...explosive, ...block, 'stemming'] as const;
  const volumeOf = (v: Record<(typeof block)[number], number>) =>
    rockVolume({ length: v.burden, width: v.spacing, height: v.benchHeight });

  // Without a hole diameter the charge is still known; with one, it must fit.
  const fits = (chargeDiameterMm: number) => {
    if (all.holeDiameterMm !== null && chargeDiameterMm > all.holeDiameterMm) {
      throw new BlastInputError('Explosive diameter cannot be larger than the hole diameter.');
    }
  };
  return {
    holeDepth: using(['benchHeight'], (v) => v.benchHeight + v.subgrade),
    specificCharge: using(hole, (v) => designHole(v).specificCharge),
    linearDensity: using(explosive, (v) => {
      fits(v.chargeDiameterMm);
      return linearChargeDensity(v);
    }),
    charge: using([...explosive, 'benchHeight', 'stemming'], (v) => {
      fits(v.chargeDiameterMm);
      return chargePerHole({ ...v, linearDensity: linearChargeDensity(v) });
    }),
    volume: using(block, volumeOf),
    mass: using([...block, 'rockDensity'], (v) =>
      rockMass({ volume: volumeOf(v), densityTm3: v.rockDensity }),
    ),
  };
}
