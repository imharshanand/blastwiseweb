import {
  analyseBench,
  BlastInputError,
  blastParameterNames,
  createBenchDesign,
  createDelayPlan,
  isMiddle,
  mapBlastParameters,
  type BenchAnalysis,
  type BenchDesign,
  type BlastParameter,
  type BlastParameters,
  type StartPoint,
} from '../../core';
import { createDesigner } from '../../shared/designer';
import { exact } from '../../shared/format';
import { parseNumber, parseWhole } from '../../shared/numbers';

/** Everything typed on the bench page, exactly as typed. */
export interface BenchForm {
  readonly parameters: Readonly<Record<BlastParameter, string>>;
  readonly holes: string;
  readonly within: string;
  /** The id keeps each field's place when another row is removed. */
  readonly rowDelays: readonly { readonly id: string; readonly value: string }[];
  readonly initial: string;
  readonly window: string;
  readonly start: StartPoint;
  readonly rightExtra: string;
  readonly charge: string;
  readonly distance: string;
  readonly siteK: string;
  readonly siteB: string;
  readonly limit: string;
  readonly limitSource: string | null;
}

export const rowDelay = (value: string) => ({ id: crypto.randomUUID(), value });

export const emptyBenchForm = (): BenchForm => ({
  parameters: mapBlastParameters(() => ''),
  holes: '',
  within: '',
  rowDelays: [rowDelay('')],
  initial: '0',
  window: '8',
  start: 'topLeft',
  rightExtra: '0',
  charge: '',
  distance: '',
  siteK: '',
  siteB: '',
  limit: '',
  limitSource: null,
});

/** A simple layout that only shows how the page works. */
export const exampleBenchForm = (): BenchForm => ({
  ...emptyBenchForm(),
  holes: '6',
  within: '17',
  rowDelays: ['42', '65'].map(rowDelay),
});

/** A form that reads back as `design`. */
export function benchFormFrom(design: BenchDesign): BenchForm {
  const { plan } = design;
  const text = (value: number | null) => (value === null ? '' : exact(value));
  return {
    parameters: mapBlastParameters((key) => text(design.parameters?.[key] ?? null)),
    holes: exact(plan.holesPerRow),
    within: exact(plan.delayWithinRow),
    rowDelays: plan.delaysBetweenRows.map((delay) => rowDelay(exact(delay))),
    initial: exact(plan.initialTime),
    window: exact(plan.delayWindow),
    start: plan.start,
    rightExtra: exact(plan.rightSideExtra),
    charge: text(design.chargePerHole),
    distance: text(design.distance),
    siteK: text(design.siteK),
    siteB: text(design.siteB),
    limit: text(design.velocityLimit),
    limitSource: design.limitSource,
  };
}

export const useBenchDesigner = createDesigner(emptyBenchForm());

/** The parameters typed so far: null when empty, NaN when not a number. */
export const readParameters = (texts: BenchForm['parameters']): BlastParameters =>
  mapBlastParameters((key) => (texts[key] === '' ? null : (parseNumber(texts[key]) ?? NaN)));

/** Either the finished layout or why there is none, so nothing outdated shows. */
export type BenchResult =
  | { readonly analysis: BenchAnalysis }
  | { readonly analysis: null; readonly problem: string; readonly wrong: boolean };

export function readBenchForm(form: BenchForm): BenchResult {
  // The extra delay only exists in a V pattern.
  const extra = isMiddle(form.start) ? form.rightExtra : '0';
  const rows = form.rowDelays.map((row) => row.value);
  if ([form.holes, form.within, form.initial, form.window, extra, ...rows].includes('')) {
    return {
      analysis: null,
      problem: 'Enter the holes per row and delays to see your layout.',
      wrong: false,
    };
  }
  const whole = (text: string, name: string) => {
    const value = parseWhole(text);
    if (value === null) throw new BlastInputError(`${name} must be a whole number.`);
    return value;
  };
  const optional = (text: string, name: string) => {
    if (text === '') return null;
    const value = parseNumber(text);
    if (value === null) throw new BlastInputError(`${name} must be a number.`);
    return value;
  };
  try {
    const design = createBenchDesign({
      plan: createDelayPlan({
        holesPerRow: whole(form.holes, 'Holes per row'),
        initialTime: whole(form.initial, 'Initial time'),
        delayWithinRow: whole(form.within, 'Delay within rows'),
        delaysBetweenRows: rows.map((row) => whole(row, 'Delay between rows')),
        delayWindow: whole(form.window, 'Delay window'),
        start: form.start,
        rightSideExtra: whole(extra, 'Extra delay'),
      }),
      parameters: mapBlastParameters((key) =>
        optional(form.parameters[key], blastParameterNames[key]),
      ),
      chargePerHole: optional(form.charge, 'Charge per hole'),
      distance: optional(form.distance, 'Distance'),
      siteK: optional(form.siteK, 'Site constant K'),
      siteB: optional(form.siteB, 'Site constant b'),
      velocityLimit: optional(form.limit, 'Vibration limit'),
      limitSource: form.limitSource,
    });
    return { analysis: analyseBench(design) };
  } catch (error) {
    if (!(error instanceof BlastInputError)) throw error;
    return { analysis: null, problem: error.message, wrong: true };
  }
}
