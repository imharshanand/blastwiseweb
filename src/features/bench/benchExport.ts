import {
  analyseBlastParameters,
  blastParameterKeys,
  isMiddle,
  rowCount,
  type BenchAnalysis,
  type BlastParameters,
  type BlastResult,
  type DelayAnalysis,
} from '../../core';
import type { DrawingExport, ExportFrame } from '../../shared/drawingExport';
import { counted, exact, kilograms, trimmed } from '../../shared/format';
import { lightPalette, type Palette } from '../../shared/palette';
import type { Report, ReportTable } from '../../shared/report';
import { benchPaint, benchSize } from './benchDrawing';
import {
  chargeText,
  millimetresPerSecond,
  overlapText,
  parameterFields,
  startNames,
  vibrationNote,
  vibrationText,
} from './benchText';

/** Blast time from the first hole until the last delay window ends, ms. */
const span = ({ lastFiringTime, plan }: DelayAnalysis) =>
  lastFiringTime - plan.initialTime + plan.delayWindow;

const between = (low: number, high: number, value: number) => Math.min(high, Math.max(low, value));

/** How long the firing order takes on screen: slow motion within limits. */
export const playbackMs = (delays: DelayAnalysis) => between(2000, 12000, span(delays) * 20);

const maxFrames = 60;

/**
 * Times shown in the animation: one each time something fires. Very large
 * layouts skip evenly, but always end on the last hole.
 */
export function frameTimes(delays: DelayAnalysis): number[] {
  const times = [...new Set(delays.holes.map((hole) => hole.time))].sort((a, b) => a - b);
  if (times.length <= maxFrames) return times;
  return Array.from(
    { length: maxFrames },
    (_, i) => times[Math.round((i * (times.length - 1)) / (maxFrames - 1))]!,
  );
}

/** The bench layout, with its firing order as an animation. */
export function benchDrawingExport(analysis: BenchAnalysis, palette: Palette): DrawingExport {
  const { delays } = analysis;
  const { plan } = delays;
  const vibration = vibrationText(analysis);
  const charge = chargeText(analysis);
  const overlaps = delays.overlappingHoles.length > 0;
  const paintAt = (now: number | null) => benchPaint(delays, palette, { now });

  const shown = frameTimes(delays);
  const slowdown = playbackMs(delays) / span(delays);
  const frames = shown.map((time, i): ExportFrame => {
    const next = shown[i + 1] ?? time + plan.delayWindow;
    return {
      caption: `${time} ms`,
      // Viewers slow down or skip frames shorter than this.
      durationMs: between(60, 12000, Math.round((next - time) * slowdown)),
      paint: paintAt(time),
    };
  });

  return {
    name: 'blastwise-bench',
    title: 'Bench delay layout',
    warnings: [
      ...(overlaps ? [`${overlapText(analysis)}.`] : []),
      ...(analysis.exceedsLimit ? [vibration!] : []),
    ],
    notes: [
      ...(isMiddle(plan.start)
        ? [
            'V pattern: each row fires from the middle outwards' +
              (plan.rightSideExtra === 0
                ? '.'
                : `, the right side ${plan.rightSideExtra} ms later.`),
          ]
        : []),
      ...(overlaps ? [] : [`${overlapText(analysis)}.`]),
      `${counted(rowCount(plan), 'row')} of ${counted(plan.holesPerRow, 'hole')}, starting at the ` +
        `${startNames[plan.start]} (ringed hole). Times in ms. ` +
        `Last hole at ${delays.lastFiringTime} ms.`,
      ...(charge ? [charge] : []),
      ...(vibration && !analysis.exceedsLimit ? [vibration] : []),
      ...(vibration ? [vibrationNote] : []),
      'Nominal times; detonator scatter is not included. Not to scale.',
    ],
    palette,
    size: benchSize(plan),
    paint: paintAt(null),
    frames: [
      { caption: 'Before firing', durationMs: 800, paint: paintAt(plan.initialTime - 1) },
      ...frames,
      { caption: 'All holes fired', durationMs: 2000, paint: paintAt(null) },
    ],
  };
}

/** Columns of firing times that fit across a page. */
const timesPerTable = 12;

function parameterTable(parameters: BlastParameters): ReportTable {
  const results = analyseBlastParameters(parameters);
  const result = (name: string, value: BlastResult, unit: string) =>
    value === null
      ? []
      : [[name, 'value' in value ? `${trimmed(value.value)} ${unit}` : value.problem]];
  return {
    title: 'Blast design parameters',
    headers: null,
    rows: [
      ...blastParameterKeys.flatMap((key) => {
        const value = parameters[key];
        const { label, unit } = parameterFields[key];
        return value === null ? [] : [[label, `${exact(value)} ${unit}`]];
      }),
      ...result('Hole depth', results.holeDepth, 'm'),
      ...result('Linear charge density', results.linearDensity, 'kg/m'),
      ...result('Calculated explosive per hole', results.charge, 'kg'),
      ...result('Volume of rock per hole', results.volume, 'm³'),
      ...result('Rock per hole', results.mass, 't'),
      ...result('Specific charge factor', results.specificCharge, 'kg/m³'),
    ],
  };
}

/** Always in light colours, because it is printed on white. */
export function benchReport(analysis: BenchAnalysis): Report {
  const { design, delays } = analysis;
  const { plan } = design;
  const drawing = benchDrawingExport(analysis, lightPalette);
  const optional = (value: number | null, unit = '') =>
    value === null ? 'Not entered' : `${exact(value)} ${unit}`.trimEnd();
  const middle = isMiddle(plan.start);

  const times = (from: number): ReportTable => {
    const to = Math.min(from + timesPerTable, plan.holesPerRow);
    return {
      title: `Firing times in ms, holes ${from + 1} to ${to}`,
      headers: ['Row', ...Array.from({ length: to - from }, (_, i) => `${from + i + 1}`)],
      rows: Array.from({ length: rowCount(plan) }, (_, row) => [
        `${row + 1}`,
        ...delays.holes
          .slice(row * plan.holesPerRow + from, row * plan.holesPerRow + to)
          .map((hole) => `${hole.time}${hole.overlaps ? '*' : ''}`),
      ]),
    };
  };

  return {
    name: 'blastwise-bench',
    title: 'Bench blast design',
    drawings: [drawing],
    warnings: drawing.warnings,
    tables: [
      ...(design.parameters ? [parameterTable(design.parameters)] : []),
      {
        title: 'Inputs',
        headers: null,
        rows: [
          ['Rows', `${rowCount(plan)}`],
          ['Holes per row', `${plan.holesPerRow}`],
          ['Firing starts at', startNames[plan.start]],
          ['First hole', `${plan.initialTime} ms`],
          ['Delay within rows', `${plan.delayWithinRow} ms`],
          ...(middle ? [['Extra delay, right side', `${plan.rightSideExtra} ms`]] : []),
          ...(plan.delaysBetweenRows.length > 0
            ? [['Delays between rows, first to last', `${plan.delaysBetweenRows.join(', ')} ms`]]
            : []),
          ['Delay window', `${plan.delayWindow} ms`],
          ['Charge per hole', optional(design.chargePerHole, 'kg')],
          ['Distance to the nearest structure', optional(design.distance, 'm')],
          ['Site constant K', optional(design.siteK)],
          ['Site constant b', optional(design.siteB)],
          ['Vibration limit', optional(design.velocityLimit, 'mm/s')],
          ...(design.limitSource ? [['Limit taken from', design.limitSource]] : []),
        ],
      },
      {
        title: 'Results',
        headers: null,
        rows: [
          ['Holes', `${delays.holes.length}`],
          ['Last hole fires at', `${delays.lastFiringTime} ms`],
          [`Holes overlapping within ${plan.delayWindow} ms`, `${delays.overlappingHoles.length}`],
          ['Most holes in one window', `${delays.maxHolesInWindow}`],
          ...(analysis.totalCharge === null
            ? []
            : [['Total explosive', kilograms(analysis.totalCharge)]]),
          ...(analysis.maxChargePerDelay === null
            ? []
            : [['Maximum charge per delay', kilograms(analysis.maxChargePerDelay)]]),
          [
            'Predicted vibration',
            analysis.peakVelocity === null
              ? 'Not predicted'
              : millimetresPerSecond(analysis.peakVelocity),
          ],
        ],
      },
      ...Array.from({ length: Math.ceil(plan.holesPerRow / timesPerTable) }, (_, i) =>
        times(i * timesPerTable),
      ),
    ],
    notes: [
      ...(delays.overlappingHoles.length > 0
        ? ['An asterisk marks a firing time that overlaps another.']
        : []),
      `Holes are numbered from the ${middle ? 'left' : 'starting corner'}, rows from the side where firing starts.`,
      ...(middle ? ['V pattern: each row fires from the middle outwards.'] : []),
      ...(analysis.peakVelocity === null ? [] : [vibrationNote]),
      'Nominal times; detonator scatter is not included. The drawing is not to scale.',
    ],
  };
}
