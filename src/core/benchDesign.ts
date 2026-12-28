import {
  blastParametersFromJson,
  blastParametersToJson,
  checkBlastParameters,
  type BlastParameters,
} from './blastParameters';
import {
  analyseDelays,
  delayPlanFromJson,
  delayPlanToJson,
  unsupportedLayout,
  type DelayAnalysis,
  type DelayPlan,
} from './delayPlan';
import { requirePositive } from './errors';
import { peakParticleVelocity } from './formulas';
import { JsonReader, type JsonObject } from './json';
import { markValidated, type Validated } from './validated';

/**
 * A bench layout with its optional charge and vibration inputs.
 *
 * Every optional value can be missing on its own, so that a half-filled design
 * can be saved without losing anything. Results that need a missing value are
 * null in `BenchAnalysis`.
 */
export interface BenchDesignInput {
  plan: DelayPlan;
  /** Geometry and explosive of one hole, or null if none was entered. */
  parameters: BlastParameters | null;
  /** kg, the same in every hole. */
  chargePerHole: number | null;
  /** From the nearest hole to the structure, m. */
  distance: number | null;
  /** Site constants of `peakParticleVelocity`. */
  siteK: number | null;
  siteB: number | null;
  /** Highest peak particle velocity the user accepts, mm/s. */
  velocityLimit: number | null;
  /** Where the limit was taken from, or null if it was typed. */
  limitSource: string | null;
}

export type BenchDesign = Validated<BenchDesignInput>;

export function createBenchDesign(input: BenchDesignInput): BenchDesign {
  const optional: [number | null, string][] = [
    [input.chargePerHole, 'Charge per hole'],
    [input.distance, 'Distance to the structure'],
    [input.siteK, 'Site constant K'],
    [input.siteB, 'Site constant b'],
    [input.velocityLimit, 'Vibration limit'],
  ];
  for (const [value, name] of optional) {
    if (value !== null) requirePositive(value, name);
  }
  return markValidated({
    ...input,
    parameters: checkBlastParameters(input.parameters),
    limitSource: input.velocityLimit === null ? null : input.limitSource,
  });
}

/** Throws `BlastInputError` for unknown versions, wrong types or invalid values. */
export function benchDesignFromJson(json: unknown): BenchDesign {
  const reader = new JsonReader(json, unsupportedLayout);
  if (reader.get('version') !== 1) throw unsupportedLayout();
  return createBenchDesign({
    plan: delayPlanFromJson(reader.get('plan')),
    parameters: blastParametersFromJson(reader.optionalObject('blastParameters')),
    chargePerHole: reader.optionalNumber('chargePerHoleKg'),
    distance: reader.optionalNumber('distanceM'),
    siteK: reader.optionalNumber('siteK'),
    siteB: reader.optionalNumber('siteB'),
    velocityLimit: reader.optionalNumber('velocityLimitMmS'),
    limitSource: reader.optionalString('limitSource'),
  });
}

export const benchDesignToJson = (design: BenchDesign): JsonObject => ({
  version: 1,
  plan: delayPlanToJson(design.plan),
  chargePerHoleKg: design.chargePerHole,
  distanceM: design.distance,
  siteK: design.siteK,
  siteB: design.siteB,
  velocityLimitMmS: design.velocityLimit,
  limitSource: design.limitSource,
  // Left out when unused, so that such files stay the same as the mobile app's.
  ...(design.parameters && { blastParameters: blastParametersToJson(design.parameters) }),
});

/** Firing times, charges and predicted vibration of a bench design. */
export interface BenchAnalysis {
  readonly design: BenchDesign;
  readonly delays: DelayAnalysis;
  /** kg. */
  readonly totalCharge: number | null;
  /** Most explosive firing within any single delay window, kg. */
  readonly maxChargePerDelay: number | null;
  /** Predicted at the structure, mm/s. */
  readonly peakVelocity: number | null;
  /** Null when there is no prediction or no limit to compare it with. */
  readonly exceedsLimit: boolean | null;
}

export function analyseBench(design: BenchDesign): BenchAnalysis {
  const delays = analyseDelays(design.plan);
  const { chargePerHole: charge, siteK: k, siteB: b, distance, velocityLimit } = design;
  const maxChargePerDelay = charge === null ? null : charge * delays.maxHolesInWindow;
  const peakVelocity =
    k === null || b === null || distance === null || maxChargePerDelay === null
      ? null
      : peakParticleVelocity({ k, b, distance, chargePerDelay: maxChargePerDelay });
  return {
    design,
    delays,
    totalCharge: charge === null ? null : charge * delays.holes.length,
    maxChargePerDelay,
    peakVelocity,
    exceedsLimit:
      peakVelocity === null || velocityLimit === null ? null : peakVelocity > velocityLimit,
  };
}
