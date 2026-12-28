import { BlastInputError, requireNonNegative, requirePositive } from './errors';

/** Volume of a rectangular block of rock, in m³. All inputs in metres. */
export function rockVolume(v: { length: number; width: number; height: number }): number {
  return inRange(
    requirePositive(v.length, 'Length') *
      requirePositive(v.width, 'Width') *
      requirePositive(v.height, 'Height'),
  );
}

/** Highest rock density accepted, t/m³, to catch kg/m³ typed by mistake. */
const maxRockDensity = 10;

/** Mass of rock in t, from its volume in m³ and its density in t/m³. */
export function rockMass(v: { volume: number; densityTm3: number }): number {
  requirePositive(v.volume, 'Volume');
  requirePositive(v.densityTm3, 'Density of rock');
  if (v.densityTm3 > maxRockDensity) {
    throw new BlastInputError('Density of rock is too high. Enter it in t/m³, for example 2.7.');
  }
  return inRange(v.volume * v.densityTm3);
}

/**
 * Highest explosive density accepted, g/cc. Blasting explosives are well below
 * it (cast boosters reach about 1.6), so a larger number is a unit mistake,
 * such as 1150 kg/m³ typed as g/cc.
 */
export const maxDensityGcc = 2.5;

/** Explosive mass per metre of charged hole, in kg/m. */
export function linearChargeDensity(v: { chargeDiameterMm: number; densityGcc: number }): number {
  const { chargeDiameterMm, densityGcc } = v;
  requirePositive(chargeDiameterMm, 'Explosive diameter');
  requirePositive(densityGcc, 'Explosive density');
  if (densityGcc > maxDensityGcc) {
    throw new BlastInputError('Explosive density is too high. Enter it in g/cc, for example 1.15.');
  }
  // (π/4)·d² with d in mm gives mm²; × g/cc ÷ 1000 gives kg/m.
  return inRange(((Math.PI / 4) * chargeDiameterMm * chargeDiameterMm * densityGcc) / 1000);
}

/**
 * Explosive mass in one hole, in kg. Lengths in metres.
 *
 * Hole depth is `benchHeight` + `subgrade`; `stemming` and `deck` are the
 * uncharged lengths.
 */
export function chargePerHole(v: {
  benchHeight: number;
  subgrade: number;
  stemming: number;
  deck: number;
  linearDensity: number;
}): number {
  requirePositive(v.benchHeight, 'Bench height');
  requireNonNegative(v.subgrade, 'Subgrade');
  requireNonNegative(v.stemming, 'Stemming');
  requireNonNegative(v.deck, 'Deck');
  requirePositive(v.linearDensity, 'Linear charge density');
  const chargedLength = v.benchHeight + v.subgrade - v.stemming - v.deck;
  if (chargedLength <= 0) {
    throw new BlastInputError('Stemming plus deck must be shorter than the hole depth.');
  }
  return inRange(chargedLength * v.linearDensity);
}

/**
 * Peak particle velocity in mm/s, from the USBM square-root scaled-distance
 * predictor `V = K · (D / √Q)^-b`.
 *
 * `k` and `b` are site constants fitted from monitored blasts, with distance in
 * m, charge in kg and velocity in mm/s; constants fitted in other units do not
 * apply. Constants of the best-fit line predict the average blast, so about
 * half of all blasts exceed the result.
 */
export function peakParticleVelocity(v: {
  k: number;
  b: number;
  distance: number;
  chargePerDelay: number;
}): number {
  requirePositive(v.k, 'Site constant K');
  requirePositive(v.b, 'Site constant b');
  requirePositive(v.distance, 'Distance');
  requirePositive(v.chargePerDelay, 'Charge per delay');
  return inRange(v.k * Math.pow(v.distance / Math.sqrt(v.chargePerDelay), -v.b));
}

export interface HoleDesign {
  /** Drilled depth, m. */
  readonly holeDepth: number;
  /** Explosive per hole, kg. */
  readonly charge: number;
  /**
   * Rock broken per hole, m³: burden × spacing × bench height. Subgrade is
   * drilled below the bench floor and is not counted as broken rock.
   */
  readonly volume: number;
  /** Specific charge (powder factor), kg/m³. */
  readonly specificCharge: number;
}

/**
 * Validates the geometry of one production hole and computes every output
 * together, so the values always describe the same hole.
 */
export function designHole(v: {
  holeDiameterMm: number;
  chargeDiameterMm: number;
  densityGcc: number;
  burden: number;
  spacing: number;
  benchHeight: number;
  stemming: number;
  subgrade: number;
  deck: number;
}): HoleDesign {
  requirePositive(v.holeDiameterMm, 'Hole diameter');
  if (v.chargeDiameterMm > v.holeDiameterMm) {
    throw new BlastInputError('Explosive diameter cannot be larger than the hole diameter.');
  }
  const charge = chargePerHole({ ...v, linearDensity: linearChargeDensity(v) });
  requirePositive(v.burden, 'Burden');
  requirePositive(v.spacing, 'Spacing');
  const volume = inRange(v.burden * v.spacing * v.benchHeight);
  return {
    holeDepth: v.benchHeight + v.subgrade,
    charge,
    volume,
    specificCharge: inRange(charge / volume),
  };
}

function inRange(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new BlastInputError('These values are out of range. Check the units.');
  }
  return value;
}
