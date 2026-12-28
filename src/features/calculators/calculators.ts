import {
  chargePerHole,
  designHole,
  linearChargeDensity,
  peakParticleVelocity,
  rockVolume,
} from '../../core';

export interface CalculatorInput<Id extends string = string> {
  readonly id: Id;
  readonly label: string;
  readonly unit?: string;
  /** An empty field counts as 0. */
  readonly optional?: boolean;
  /** Heading this input appears under. */
  readonly group?: string;
}

export interface CalculatorOutput {
  readonly label: string;
  readonly value: number;
  readonly unit: string;
}

/**
 * Describes one calculator. A single page renders them all, so adding a
 * calculator means adding an entry below.
 */
export interface Calculator {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly formula: readonly string[];
  /** What the result assumes or leaves out. Shown under the formula. */
  readonly note?: string;
  readonly inputs: readonly CalculatorInput[];
  /** Throws `BlastInputError` when the values do not make sense together. */
  readonly compute: (values: Readonly<Record<string, number>>) => readonly CalculatorOutput[];
}

/** Checks that `compute` only reads inputs that exist. */
const calculator = <const Id extends string>(
  definition: Omit<Calculator, 'inputs' | 'compute'> & {
    readonly inputs: readonly CalculatorInput<Id>[];
    readonly compute: (
      values: Readonly<Record<NoInfer<Id>, number>>,
    ) => readonly CalculatorOutput[];
  },
) => definition as Calculator;

export const calculators: readonly Calculator[] = [
  calculator({
    id: 'design-parameters',
    title: 'Blast design parameters',
    summary: 'Hole depth, charge, volume and specific charge',
    formula: [
      'Hole depth = bench height + subgrade',
      'Charge = (hole depth − stemming − deck) × linear charge density',
      'Volume = burden × spacing × bench height',
      'Specific charge = charge ÷ volume',
    ],
    note: 'For vertical holes with one explosive. Boosters are not included. If bulk explosive fills the hole, enter the hole diameter as the explosive diameter.',
    inputs: [
      { id: 'holeDiameterMm', label: 'Hole diameter', unit: 'mm', group: 'Hole and explosive' },
      {
        id: 'chargeDiameterMm',
        label: 'Explosive diameter',
        unit: 'mm',
        group: 'Hole and explosive',
      },
      { id: 'densityGcc', label: 'Explosive density', unit: 'g/cc', group: 'Hole and explosive' },
      { id: 'burden', label: 'Burden', unit: 'm', group: 'Pattern' },
      { id: 'spacing', label: 'Spacing', unit: 'm', group: 'Pattern' },
      { id: 'benchHeight', label: 'Bench height', unit: 'm', group: 'Hole depth' },
      { id: 'subgrade', label: 'Subgrade', unit: 'm', optional: true, group: 'Hole depth' },
      { id: 'deck', label: 'Deck', unit: 'm', optional: true, group: 'Hole depth' },
      { id: 'stemming', label: 'Stemming', unit: 'm', group: 'Hole depth' },
    ],
    compute: (values) => {
      const hole = designHole(values);
      return [
        { label: 'Hole depth', value: hole.holeDepth, unit: 'm' },
        { label: 'Charge per hole', value: hole.charge, unit: 'kg' },
        { label: 'Volume per hole', value: hole.volume, unit: 'm³' },
        { label: 'Specific charge', value: hole.specificCharge, unit: 'kg/m³' },
      ];
    },
  }),
  calculator({
    id: 'rock-volume',
    title: 'Volume of rock',
    summary: 'Volume of a rectangular block',
    formula: ['Volume = length × width × height'],
    inputs: [
      { id: 'length', label: 'Length', unit: 'm' },
      { id: 'width', label: 'Width', unit: 'm' },
      { id: 'height', label: 'Height', unit: 'm' },
    ],
    compute: (values) => [{ label: 'Volume', value: rockVolume(values), unit: 'm³' }],
  }),
  calculator({
    id: 'linear-charge-density',
    title: 'Linear charge density',
    summary: 'Explosive per metre of charged hole',
    formula: ['Linear charge density = π × d² × ρ ÷ 4000'],
    inputs: [
      { id: 'chargeDiameterMm', label: 'Explosive diameter (d)', unit: 'mm' },
      { id: 'densityGcc', label: 'Explosive density (ρ)', unit: 'g/cc' },
    ],
    compute: (values) => [
      { label: 'Linear charge density', value: linearChargeDensity(values), unit: 'kg/m' },
    ],
  }),
  calculator({
    id: 'charge-per-hole',
    title: 'Explosive per hole',
    summary: 'Charge from a known linear charge density',
    formula: ['Charge = (bench height + subgrade − stemming − deck) × linear charge density'],
    inputs: [
      { id: 'benchHeight', label: 'Bench height', unit: 'm' },
      { id: 'subgrade', label: 'Subgrade', unit: 'm', optional: true },
      { id: 'stemming', label: 'Stemming', unit: 'm' },
      { id: 'deck', label: 'Deck', unit: 'm', optional: true },
      { id: 'linearDensity', label: 'Linear charge density', unit: 'kg/m' },
    ],
    compute: (values) => [
      { label: 'Explosive per hole', value: chargePerHole(values), unit: 'kg' },
    ],
  }),
  calculator({
    id: 'vibration',
    title: 'Vibration prediction',
    summary: 'Peak particle velocity (USBM equation)',
    formula: ['V = K × (D ÷ √Q)⁻ᵇ'],
    note: 'K and b must come from blasts monitored at your site, fitted in mm/s, m and kg. With best-fit constants this is the average: about half of blasts will exceed it. To check against a limit, use constants from the 95% upper line.',
    inputs: [
      { id: 'k', label: 'Site constant K' },
      { id: 'b', label: 'Site constant b' },
      { id: 'distance', label: 'Distance (D)', unit: 'm' },
      { id: 'chargePerDelay', label: 'Maximum charge per delay (Q)', unit: 'kg' },
    ],
    compute: (values) => [
      { label: 'Peak particle velocity', value: peakParticleVelocity(values), unit: 'mm/s' },
    ],
  }),
];

/**
 * Up to four decimals without trailing zeros. Very small values keep
 * significant digits so that they never show as 0.
 */
export const formatResult = (value: number) =>
  value !== 0 && Math.abs(value) < 0.001
    ? value.toPrecision(3)
    : value.toFixed(4).replace(/\.?0+$/, '');
