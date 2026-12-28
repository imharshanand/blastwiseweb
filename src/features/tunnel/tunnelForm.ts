import {
  analyseTunnel,
  BlastInputError,
  createTunnelDesign,
  type Cartridge,
  type HoleLoad,
  type HoleRow,
  type TunnelAnalysis,
  type TunnelDesign,
} from '../../core';
import { createDesigner } from '../../shared/designer';
import { exact } from '../../shared/format';
import { parseNumber, parseWhole } from '../../shared/numbers';

export interface FieldSpec {
  readonly label: string;
  readonly unit?: string;
  readonly whole?: boolean;
  /** Empty counts as 0. */
  readonly optional?: boolean;
}

export const generalSpecs: readonly FieldSpec[] = [
  { label: 'Width', unit: 'm' },
  { label: 'Height at centre', unit: 'm' },
  { label: 'Hole diameter', unit: 'mm' },
  { label: 'Drilled depth', unit: 'm' },
  { label: 'Expected pull', unit: 'm' },
];
export const cartridgeSpecs: readonly FieldSpec[] = [
  { label: 'Diameter', unit: 'mm' },
  { label: 'Length', unit: 'mm' },
  { label: 'Weight', unit: 'kg' },
];
export const cutSpecs: readonly FieldSpec[] = [
  { label: 'Cut rows', whole: true },
  { label: 'Lowest cut row above floor', unit: 'm' },
  { label: 'Cut row spacing', unit: 'm' },
];
export const minDistanceSpec: FieldSpec = { label: 'Closest allowed holes', unit: 'm' };
export const windowSpec: FieldSpec = { label: 'Delay window', unit: 'ms', whole: true };

/** The kinds of hole group a round is built from. */
const shapes = {
  stab: [{ label: 'Depth', unit: 'm' }],
  column: [
    { label: 'Distance from previous column', unit: 'm' },
    { label: 'Angle to the face', unit: '°' },
  ],
  ring: [
    { label: 'Radius', unit: 'm' },
    { label: 'Holes', whole: true },
    { label: 'First hole above springline', unit: '°' },
  ],
  row: [
    { label: 'Height above floor', unit: 'm' },
    { label: 'Holes', whole: true },
    { label: 'Gap to wall', unit: 'm' },
  ],
  walls: [
    { label: 'Holes per side', whole: true },
    { label: 'Lowest hole above floor', unit: 'm' },
    { label: 'Uncharged between', whole: true, optional: true },
  ],
  crown: [
    { label: 'Holes', whole: true },
    { label: 'First hole above springline', unit: '°' },
    { label: 'Uncharged between', whole: true, optional: true },
  ],
} satisfies Record<string, readonly FieldSpec[]>;
export type GroupKind = keyof typeof shapes;

const loadSpecs: readonly FieldSpec[] = [
  { label: 'Delay number', whole: true },
  { label: 'Cartridge 1 per hole', whole: true, optional: true },
  { label: 'Cartridge 2 per hole', whole: true, optional: true },
];
export const groupSpecs = (kind: GroupKind): readonly FieldSpec[] => [
  ...shapes[kind],
  ...loadSpecs,
];

/** Typed values of one hole group, in the order of `groupSpecs`. */
export interface GroupForm {
  readonly id: string;
  readonly kind: GroupKind;
  readonly values: readonly string[];
}

const pad = (specs: readonly FieldSpec[], values: readonly string[] = []) =>
  specs.map((_, i) => values[i] ?? '');

export const groupForm = (kind: GroupKind, values?: readonly string[]): GroupForm => ({
  id: crypto.randomUUID(),
  kind,
  values: pad(groupSpecs(kind), values),
});

/** Everything typed on the tunnel page, exactly as typed. */
export interface TunnelForm {
  readonly general: readonly string[];
  readonly cartridge1: readonly string[];
  readonly cartridge2: readonly string[];
  readonly cut: readonly string[];
  readonly minDistance: string;
  readonly window: string;
  readonly stab: GroupForm | null;
  readonly columns: readonly GroupForm[];
  readonly rings: readonly GroupForm[];
  readonly rows: readonly GroupForm[];
  readonly walls: GroupForm | null;
  readonly crown: GroupForm;
  readonly lifters: GroupForm;
  /** One text per delay number, kept while the number is edited. */
  readonly delayTimes: Readonly<Record<number, string>>;
  /** Cleared when the user confirms that the values are their own. */
  readonly isExample: boolean;
}

export const emptyTunnelForm = (): TunnelForm => ({
  general: pad(generalSpecs),
  cartridge1: pad(cartridgeSpecs),
  cartridge2: pad(cartridgeSpecs),
  cut: pad(cutSpecs),
  minDistance: '',
  window: '8',
  stab: groupForm('stab'),
  columns: [groupForm('column')],
  rings: [groupForm('ring')],
  rows: [groupForm('row')],
  walls: groupForm('walls'),
  crown: groupForm('crown'),
  lifters: groupForm('row'),
  delayTimes: {},
  isExample: false,
});

/**
 * Invented numbers that only show how the page works. They do not come from a
 * real round and are not a recommendation, so delay times stay empty.
 */
export const exampleTunnelForm = (): TunnelForm => ({
  general: ['6', '5.5', '43', '2.4', '2.1'],
  cartridge1: ['35', '270', '0.3'],
  cartridge2: ['25', '200', '0.11'],
  cut: ['3', '1.2', '0.6'],
  minDistance: '0.2',
  window: '8',
  stab: groupForm('stab', ['1.3', '1', '3']),
  columns: [
    groupForm('column', ['0.8', '75', '2', '6']),
    groupForm('column', ['0.6', '82', '3', '6']),
    groupForm('column', ['0.8', '90', '5', '5']),
  ],
  rings: [
    groupForm('ring', ['0.8', '3', '30', '4', '4']),
    groupForm('ring', ['1.5', '5', '20', '6', '4']),
    groupForm('ring', ['2.3', '7', '15', '7', '4']),
  ],
  rows: [groupForm('row', ['0.6', '7', '0.6', '8', '5'])],
  walls: groupForm('walls', ['4', '0.7', '1', '9', '1', '5']),
  crown: groupForm('crown', ['13', '12', '1', '10', '1', '4']),
  lifters: groupForm('row', ['0', '8', '0', '11', '6']),
  delayTimes: {},
  isExample: true,
});

/** A form that reads back as `design`. */
export function tunnelFormFrom(design: TunnelDesign, isExample: boolean): TunnelForm {
  // Empty optional fields count as 0, which is easier to read.
  const count = (value: number) => (value === 0 ? '' : exact(value));
  const load = ({ delayNumber, cartridges }: HoleLoad) => [
    exact(delayNumber),
    ...cartridges.map(count),
  ];
  const cartridge = (c: Cartridge | undefined) =>
    pad(cartridgeSpecs, c && [c.diameterMm, c.lengthMm, c.massKg].map(exact));
  const row = (r: HoleRow) =>
    groupForm('row', [exact(r.height), exact(r.holes), exact(r.wallGap), ...load(r.load)]);
  const { stab, walls, crown } = design;
  return {
    general: [design.width, design.height, design.holeDiameterMm, design.depth, design.pull].map(
      exact,
    ),
    cartridge1: cartridge(design.cartridges[0]),
    cartridge2: cartridge(design.cartridges[1]),
    cut: [design.cutRows, design.lowestCutRow, design.cutRowSpacing].map(exact),
    minDistance: exact(design.minHoleDistance),
    window: exact(design.delayWindowMs),
    stab: stab && groupForm('stab', [exact(stab.depth), ...load(stab.load)]),
    columns: design.columns.map((c) =>
      groupForm('column', [exact(c.step), exact(c.angle), ...load(c.load)]),
    ),
    rings: design.rings.map((r) =>
      groupForm('ring', [exact(r.radius), exact(r.holes), exact(r.firstAngle), ...load(r.load)]),
    ),
    rows: design.rows.map(row),
    walls:
      walls &&
      groupForm('walls', [
        exact(walls.holesPerSide),
        exact(walls.lowest),
        count(walls.unchargedBetween),
        ...load(walls.load),
      ]),
    crown: groupForm('crown', [
      exact(crown.holes),
      exact(crown.firstAngle),
      count(crown.unchargedBetween),
      ...load(crown.load),
    ]),
    lifters: row(design.lifters),
    delayTimes: Object.fromEntries([...design.delayTimesMs].map(([n, ms]) => [n, exact(ms)])),
    isExample,
  };
}

export const useTunnelDesigner = createDesigner(emptyTunnelForm());

const allGroups = (form: TunnelForm): GroupForm[] =>
  [
    form.stab,
    ...form.columns,
    ...form.rings,
    ...form.rows,
    form.walls,
    form.crown,
    form.lifters,
  ].filter((group) => group !== null);

/** Delay numbers in use, in order. */
export function delayNumbers(form: TunnelForm): number[] {
  const numbers = allGroups(form)
    .map((group) => parseWhole(group.values[shapes[group.kind].length]!))
    .filter((number) => number !== null);
  return [...new Set(numbers)].sort((a, b) => a - b);
}

export const isUntouched = (form: TunnelForm) =>
  [
    ...form.general,
    ...form.cartridge1,
    ...form.cartridge2,
    ...form.cut,
    form.minDistance,
    ...allGroups(form).flatMap((group) => group.values),
  ].every((value) => value === '');

/** A one-line description of a closed group. */
export function groupSummary({ kind, values }: GroupForm): string {
  const shape: readonly FieldSpec[] = shapes[kind];
  const delay = values[shape.length];
  const parts = [
    ...(delay ? [`Delay ${delay}`] : []),
    ...shape.flatMap(({ label, unit }, i) => {
      const value = values[i];
      if (!value) return [];
      if (!unit) return [`${value} ${label.toLowerCase()}`];
      return [unit === '°' ? `${value}°` : `${value} ${unit}`];
    }),
  ];
  return parts.length === 0 ? 'Not filled in' : parts.join(' · ');
}

/** Thrown while a needed field is still empty, as opposed to wrong. */
class IncompleteInput extends Error {}

/** Either the finished round or why there is none, so nothing outdated shows. */
export type TunnelResult =
  | { readonly analysis: TunnelAnalysis }
  | { readonly analysis: null; readonly problem: string; readonly wrong: boolean };

export function readTunnelForm(form: TunnelForm): TunnelResult {
  if (isUntouched(form)) {
    const problem = 'Enter your round to see the drawing and checks.';
    return { analysis: null, problem, wrong: false };
  }
  try {
    return { analysis: analyseTunnel(parse(form)) };
  } catch (error) {
    const wrong = error instanceof BlastInputError;
    if (!wrong && !(error instanceof IncompleteInput)) throw error;
    return { analysis: null, problem: error.message, wrong };
  }
}

function readValue(where: string, spec: FieldSpec, text: string): number {
  const name = spec.label.toLowerCase();
  if (text === '') {
    if (spec.optional) return 0;
    throw new IncompleteInput(`${where}: enter ${name}.`);
  }
  const value = spec.whole ? parseWhole(text) : parseNumber(text);
  if (value === null) {
    throw new BlastInputError(
      `${where}: ${name} must be ${spec.whole ? 'a whole number' : 'a number'}.`,
    );
  }
  return value;
}

/** Throws `IncompleteInput` or `BlastInputError`, naming the field. */
function parse(form: TunnelForm): TunnelDesign {
  const readAll = (where: string, specs: readonly FieldSpec[], texts: readonly string[]) =>
    specs.map((spec, i) => readValue(where, spec, texts[i] ?? ''));

  const [width, height, holeDiameterMm, depth, pull] = readAll(
    'Tunnel',
    generalSpecs,
    form.general,
  ) as [number, number, number, number, number];
  const cartridge = (name: string, texts: readonly string[]): Cartridge => {
    const [diameterMm, lengthMm, massKg] = readAll(name, cartridgeSpecs, texts) as Three;
    return { diameterMm, lengthMm, massKg };
  };
  const cartridges = [cartridge('Cartridge 1', form.cartridge1)];
  if (form.cartridge2.some((text) => text !== '')) {
    cartridges.push(cartridge('Cartridge 2', form.cartridge2));
  }
  const [cutRows, lowestCutRow, cutRowSpacing] = readAll('Cut', cutSpecs, form.cut) as Three;

  const group = (name: string, { kind, values }: GroupForm) => {
    const numbers = readAll(name, groupSpecs(kind), values);
    const shape = shapes[kind].length;
    const [delayNumber, first, second] = numbers.slice(shape) as Three;
    if (second > 0 && cartridges.length < 2) {
      throw new IncompleteInput(`${name} uses cartridge 2. Enter its size.`);
    }
    return {
      shape: numbers.slice(0, shape) as Three,
      load: { delayNumber, cartridges: cartridges.length > 1 ? [first, second] : [first] },
    };
  };
  const row = (name: string, from: GroupForm): HoleRow => {
    const { shape, load } = group(name, from);
    const [rowHeight, holes, wallGap] = shape;
    return { height: rowHeight, holes, wallGap, load };
  };

  const stab = form.stab && group('Stab holes', form.stab);
  const columns = form.columns.map((from, i) => {
    const { shape, load } = group(`Cut column ${i + 1}`, from);
    return { step: shape[0], angle: shape[1], load };
  });
  const rings = form.rings.map((from, i) => {
    const { shape, load } = group(`Ring ${i + 1}`, from);
    return { radius: shape[0], holes: shape[1], firstAngle: shape[2], load };
  });
  const rows = form.rows.map((from, i) => row(`Stoping row ${i + 1}`, from));
  const walls = form.walls && group('Wall contour', form.walls);
  const crown = group('Crown contour', form.crown);
  const lifters = row('Lifters', form.lifters);

  return createTunnelDesign({
    width,
    height,
    holeDiameterMm,
    depth,
    pull,
    minHoleDistance: readValue('Checks', minDistanceSpec, form.minDistance),
    cartridges,
    cutRows,
    lowestCutRow,
    cutRowSpacing,
    stab: stab && { depth: stab.shape[0], load: stab.load },
    columns,
    rings,
    rows,
    walls: walls && {
      holesPerSide: walls.shape[0],
      lowest: walls.shape[1],
      unchargedBetween: walls.shape[2],
      load: walls.load,
    },
    crown: {
      holes: crown.shape[0],
      firstAngle: crown.shape[1],
      unchargedBetween: crown.shape[2],
      load: crown.load,
    },
    lifters,
    delayTimesMs: new Map(
      delayNumbers(form)
        .filter((number) => form.delayTimes[number])
        .map((number) => [
          number,
          readValue(
            'Delay times',
            { label: `Delay ${number}`, whole: true },
            form.delayTimes[number]!,
          ),
        ]),
    ),
    delayWindowMs: readValue('Checks', windowSpec, form.window),
  });
}

type Three = [number, number, number];
