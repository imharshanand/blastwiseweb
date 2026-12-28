import { faceArea, type FaceMeasure, type FiringStep, type TunnelAnalysis } from '../../core';
import type { DrawingExport } from '../../shared/drawingExport';
import { counted, exact, kilograms, metres, trimmed } from '../../shared/format';
import { lightPalette, type Palette } from '../../shared/palette';
import type { Report } from '../../shared/report';
import { facePaint, faceSize, sectionPaint, sectionSize } from './tunnelDrawing';

const exampleWarning = 'Example with invented numbers, not a real design.';

/** How long one delay stays on screen. */
export const stepMs = 800;

export const stepLabel = ({ delayNumber, timeMs, holes, charge }: FiringStep) =>
  `Delay ${delayNumber}${timeMs === null ? '' : ` at ${timeMs} ms`}: ` +
  `${counted(holes, 'hole')}, ${kilograms(charge)}`;

/** The face, with its firing order as an animation. */
export function faceExport(
  analysis: TunnelAnalysis,
  palette: Palette,
  options: { isExample: boolean; dimensions: boolean; byOrder: boolean },
): DrawingExport {
  const { dimensions, byOrder } = options;
  const paint = (step: number | null) =>
    facePaint(analysis, palette, { step, dimensions, byOrder });
  return {
    name: 'blastwise-tunnel-face',
    title: 'Tunnel round: face',
    warnings: warnings(analysis, options.isExample),
    notes: [
      ...notes(analysis),
      'Numbers in holes are delay numbers. Small open circles are uncharged holes. Hole size is not to scale.',
      ...(dimensions ? ['B is burden and S is spacing, in m, on the face.'] : []),
      byOrder
        ? 'Shades show the firing order.'
        : 'Yellow: cut. Orange: stoping. Blue: contour. Green: lifters.',
    ],
    palette,
    size: faceSize(analysis.design),
    paint: paint(null),
    frames: [
      { caption: 'Before firing', durationMs: stepMs, paint: paint(-1) },
      ...analysis.steps.map((step, i) => ({
        caption: stepLabel(step),
        durationMs: stepMs,
        paint: paint(i),
      })),
      { caption: 'All delays fired', durationMs: 2000, paint: paint(null) },
    ],
  };
}

export const sectionExport = (
  analysis: TunnelAnalysis,
  palette: Palette,
  isExample: boolean,
): DrawingExport => ({
  name: 'blastwise-tunnel-cut',
  title: 'Tunnel round: cut section',
  warnings: warnings(analysis, isExample),
  notes: [
    ...notes(analysis),
    'Cut holes seen from above, to scale in length and angle. Every cut row is the same.',
  ],
  palette,
  size: sectionSize(analysis.design),
  paint: sectionPaint(analysis, palette),
  frames: [],
});

function warnings({ issues }: TunnelAnalysis, isExample: boolean): string[] {
  const shown = 5;
  return [
    ...(isExample ? [exampleWarning] : []),
    ...issues.slice(0, shown).map((issue) => issue.message),
    ...(issues.length > shown
      ? [`BlastWise lists ${counted(issues.length - shown, 'more problem')}.`]
      : []),
  ];
}

function notes(analysis: TunnelAnalysis): string[] {
  const { design, issues, delaysWithoutTime } = analysis;
  const checked = delaysWithoutTime.length === 0;
  return [
    ...(issues.length === 0
      ? [
          `Holes are inside the profile and at least ${trimmed(design.minHoleDistance * 1000)} mm apart.`,
        ]
      : []),
    ...(checked ? [] : ['Delay overlap not checked.']),
    `${analysis.chargedHoles} charged and ${analysis.unchargedHoles} uncharged holes, ` +
      `${trimmed(design.holeDiameterMm)} mm. Depth ${metres(design.depth)}, ` +
      `expected pull ${metres(design.pull)}.`,
    `Explosive ${kilograms(analysis.totalCharge)}, powder factor ` +
      `${analysis.powderFactor.toFixed(2)} kg/m³, maximum per delay ` +
      `${kilograms(analysis.maxChargePerDelay)}${checked ? '' : ' if no delays overlap'}.`,
  ];
}

/** Always in light colours, because it is printed on white. */
export function tunnelReport(analysis: TunnelAnalysis, isExample: boolean): Report {
  const { design, groups, steps, issues, delaysWithoutTime } = analysis;
  const checked = delaysWithoutTime.length === 0;
  const length = (measure: FaceMeasure | null) => (measure ? measure.length.toFixed(2) : '–');
  const side = (x: number) =>
    Math.abs(x) < 0.005 ? 'centre' : `${Math.abs(x).toFixed(2)} ${x < 0 ? 'left' : 'right'}`;

  return {
    name: 'blastwise-tunnel',
    title: 'Tunnel blast design',
    drawings: [
      faceExport(analysis, lightPalette, { isExample, dimensions: true, byOrder: false }),
      sectionExport(analysis, lightPalette, isExample),
    ],
    warnings: [
      ...(isExample ? [exampleWarning] : []),
      ...issues.map((issue) => issue.message),
      ...(checked ? [] : ['Delay overlap not checked: some delay times are missing.']),
    ],
    tables: [
      {
        title: 'Inputs',
        headers: null,
        rows: [
          ['D-shaped tunnel', `${exact(design.width)} m wide, ${exact(design.height)} m high`],
          ['Hole diameter', `${exact(design.holeDiameterMm)} mm`],
          ['Drilled depth', `${exact(design.depth)} m`],
          ['Expected pull', `${exact(design.pull)} m`],
          ...design.cartridges.map((c, i) => [
            `Cartridge ${i + 1}`,
            `${exact(c.diameterMm)} mm × ${exact(c.lengthMm)} mm, ${exact(c.massKg)} kg`,
          ]),
          ...design.columns.map((c, i) => [
            `Cut column ${i + 1}`,
            `${exact(c.step)} m from the previous, ${exact(c.angle)}° to the face`,
          ]),
          ['Closest allowed holes', `${exact(design.minHoleDistance)} m`],
          ['Delay window', `${design.delayWindowMs} ms`],
        ],
      },
      {
        title: 'Results',
        headers: null,
        rows: [
          ['Face area', `${faceArea(design).toFixed(2)} m²`],
          ['Rock broken', `${analysis.volume.toFixed(2)} m³`],
          ['Charged holes', `${analysis.chargedHoles}`],
          ['Uncharged holes', `${analysis.unchargedHoles}`],
          ['Total explosive', kilograms(analysis.totalCharge)],
          ['Powder factor', `${analysis.powderFactor.toFixed(2)} kg/m³`],
          [
            'Maximum charge per delay',
            `${kilograms(analysis.maxChargePerDelay)}${checked ? '' : ' if no delays overlap'}`,
          ],
        ],
      },
      {
        title: 'Firing order',
        headers: ['Delay', 'Time (ms)', 'Holes', 'Explosive (kg)'],
        rows: steps.map((step) => [
          `${step.delayNumber}`,
          `${step.timeMs ?? '–'}`,
          `${step.holes}`,
          trimmed(step.charge),
        ]),
      },
      {
        title: 'Hole groups (kg and m)',
        headers: [
          'Group',
          'Delay',
          'Charged',
          ...design.cartridges.map((_, i) => `Cartridge ${i + 1}`),
          'kg per hole',
          'Total kg',
          'Length',
          'Uncharged',
          'Burden',
          'Spacing',
        ],
        rows: groups.map((group) => [
          group.name,
          `${group.load.delayNumber}`,
          `${group.chargedHoles}`,
          ...group.load.cartridges.map(String),
          trimmed(group.chargePerHole),
          trimmed(group.charge),
          group.holes[0]!.length.toFixed(2),
          group.unchargedLength.toFixed(2),
          length(group.burden),
          length(group.spacing),
        ]),
      },
      {
        title: 'Hole positions (m)',
        headers: ['Group', 'From centreline', 'Above floor', 'Length', 'kg'],
        rows: groups.flatMap((group) =>
          group.holes.map((hole) => [
            group.name,
            side(hole.x),
            hole.y.toFixed(2),
            hole.length.toFixed(2),
            hole.charged ? trimmed(group.chargePerHole) : 'uncharged',
          ]),
        ),
      },
    ],
    notes: [
      'B is burden and S is spacing, in m, on the face. In the V-cut they change with depth.',
      'Apart from the V-cut, holes are taken as straight in, without look-out. Drilling deviation is not included.',
      'Numbers in holes are delay numbers. Small open circles are uncharged holes.',
      'Nominal times; detonator scatter is not included.',
    ],
  };
}
