import { expect, test } from 'vitest';

import {
  benchDesignFromJson,
  benchDesignToJson,
  tunnelDesignFromJson,
  tunnelDesignToJson,
  type JsonObject,
} from '../core';
import { frameTimes } from './bench/benchExport';
import {
  benchFormFrom,
  emptyBenchForm,
  exampleBenchForm,
  readBenchForm,
  readParameters,
  type BenchForm,
} from './bench/benchForm';
import { benchPaint, holeAt } from './bench/benchDrawing';
import {
  emptyTunnelForm,
  exampleTunnelForm,
  groupSummary,
  readTunnelForm,
  tunnelFormFrom,
  type TunnelForm,
} from './tunnel/tunnelForm';

const stored = (json: JsonObject): unknown => JSON.parse(JSON.stringify(json));

const bench = (changes: Partial<BenchForm> = {}) =>
  readBenchForm({ ...exampleBenchForm(), ...changes });

test('a bench design survives saving and opening', () => {
  const form = {
    ...exampleBenchForm(),
    parameters: { ...emptyBenchForm().parameters, burden: '3', deck: '0', rockDensity: '2.7' },
    start: 'bottomMiddle',
    rightExtra: '9',
    charge: '62.5',
    distance: '300',
    siteK: '900',
    siteB: '1.6',
    limit: '5',
    limitSource: 'A table',
  } as const;
  const design = readBenchForm(form).analysis!.design;
  const opened = benchDesignFromJson(stored(benchDesignToJson(design)));
  expect(opened).toEqual(design);
  expect(readBenchForm(benchFormFrom(opened)).analysis!.design).toEqual(design);
});

test('a bench layout says what is missing or wrong', () => {
  expect(readBenchForm(emptyBenchForm())).toMatchObject({ analysis: null, wrong: false });
  expect(bench({ holes: '6.5' })).toMatchObject({
    problem: 'Holes per row must be a whole number.',
    wrong: true,
  });
  expect(bench({ charge: '-4' })).toMatchObject({
    problem: 'Charge per hole must be a number.',
    wrong: true,
  });
});

test('typed parameters keep empty and unreadable apart', () => {
  const texts = { ...emptyBenchForm().parameters, burden: '3', subgrade: '1m' };
  expect(readParameters(texts)).toMatchObject({ burden: 3, subgrade: NaN, deck: null });
  expect(bench({ parameters: texts })).toMatchObject({
    problem: 'Subgrade must be a number.',
    wrong: true,
  });
});

test('clicking finds the hole drawn there, from every starting point', () => {
  for (const start of ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const) {
    const { delays } = bench({ start }).analysis!;
    // The first hole's ring is drawn last, at its centre.
    const arcs: [number, number][] = [];
    const ctx = new Proxy(
      {},
      {
        get: (_, key) =>
          key === 'arc' ? (x: number, y: number) => arcs.push([x, y]) : () => ({ width: 0 }),
        set: () => true,
      },
    );
    benchPaint(delays, {} as never, { now: -1 })(ctx as unknown as CanvasRenderingContext2D);
    const [x, y] = arcs.at(-1)!;
    expect(holeAt(delays, { x, y })).toBe(delays.holes[0]);
  }
});

test('long animations are shortened but keep the first and last hole', () => {
  const { delays } = bench({ holes: '100' }).analysis!;
  const times = frameTimes(delays);
  expect(times.length).toBeLessThanOrEqual(60);
  expect(times[0]).toBe(0);
  expect(times.at(-1)).toBe(delays.lastFiringTime);
});

const tunnel = (changes: Partial<TunnelForm> = {}) =>
  readTunnelForm({ ...exampleTunnelForm(), ...changes });

test('a tunnel design survives saving and opening', () => {
  const form = { ...exampleTunnelForm(), delayTimes: { 1: '25', 2: '50' } };
  const design = readTunnelForm(form).analysis!.design;
  const opened = tunnelDesignFromJson(stored(tunnelDesignToJson(design)));
  expect(opened).toEqual(design);
  expect(readTunnelForm(tunnelFormFrom(opened, true)).analysis!.design).toEqual(design);
});

test('the tunnel example has no faults and no invented delay times', () => {
  const analysis = tunnel().analysis!;
  expect(analysis.issues).toEqual([]);
  expect(analysis.delaysWithoutTime.length).toBeGreaterThan(0);
});

test('a tunnel round says what is missing or wrong', () => {
  expect(readTunnelForm(emptyTunnelForm())).toMatchObject({ wrong: false });
  expect(tunnel({ minDistance: '' })).toMatchObject({
    problem: 'Checks: enter closest allowed holes.',
    wrong: false,
  });
  expect(tunnel({ cartridge2: ['', '', ''] })).toMatchObject({ analysis: null });
  expect(tunnel({ general: ['6', '5.5', '43', '2.4', '3'] })).toMatchObject({
    problem: 'Expected pull cannot be more than the drilled depth.',
    wrong: true,
  });
});

test('groups are summed up in one line', () => {
  expect(groupSummary(exampleTunnelForm().rings[0]!)).toBe('Delay 4 · 0.8 m · 3 holes · 30°');
  expect(groupSummary(emptyTunnelForm().crown)).toBe('Not filled in');
});
