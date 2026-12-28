import { readFileSync } from 'node:fs';

import { describe, expect, test } from 'vitest';

import {
  analyseBench,
  analyseTunnel,
  benchDesignFromJson,
  benchDesignToJson,
  BlastInputError,
  designHole,
  faceArea,
  peakParticleVelocity,
  rockVolume,
  tunnelDesignFromJson,
  tunnelDesignToJson,
  type FaceMeasure,
} from '.';

/**
 * Checks this port against answers written by the mobile app's own code. How to
 * renew them: tools/golden/README.md.
 */
interface Case {
  input: never;
  value?: unknown;
  error?: string;
}
const golden = JSON.parse(
  readFileSync(new URL('../../tools/golden/golden.json', import.meta.url), 'utf8'),
) as Record<string, Case[]>;

/** Trigonometry may differ in the last digit between languages. */
function expectSame(actual: unknown, expected: unknown, path: string) {
  if (typeof expected === 'number' && typeof actual === 'number') {
    const allowed = Math.max(1e-12, Math.abs(expected) * 1e-12);
    if (!(Math.abs(actual - expected) <= allowed)) {
      expect.fail(`${path}: got ${actual}, expected ${expected}`);
    }
  } else if (typeof expected === 'object' && expected !== null) {
    expect(Object.keys(actual as object).sort(), path).toEqual(Object.keys(expected).sort());
    for (const [key, value] of Object.entries(expected)) {
      expectSame((actual as Record<string, unknown>)[key], value, `${path}.${key}`);
    }
  } else {
    expect(actual, path).toBe(expected);
  }
}

function attempt(compute: () => unknown): Omit<Case, 'input'> {
  try {
    return { value: compute() };
  } catch (error) {
    if (error instanceof BlastInputError) return { error: error.message };
    throw error;
  }
}

const measure = (m: FaceMeasure | null) => m && [m.from.x, m.from.y, m.to.x, m.to.y, m.length];

const computations: Record<string, (input: never) => unknown> = {
  holes: designHole,
  volumes: rockVolume,
  vibrations: peakParticleVelocity,
  benches: (input) => {
    const a = analyseBench(benchDesignFromJson(input));
    return {
      json: benchDesignToJson(a.design),
      times: a.delays.holes.map((h) => h.time),
      overlaps: a.delays.holes.map((h) => h.overlaps),
      maxHolesInWindow: a.delays.maxHolesInWindow,
      lastFiringTime: a.delays.lastFiringTime,
      totalCharge: a.totalCharge,
      maxChargePerDelay: a.maxChargePerDelay,
      peakVelocity: a.peakVelocity,
      exceedsLimit: a.exceedsLimit,
    };
  },
  tunnels: (input) => {
    const a = analyseTunnel(tunnelDesignFromJson(input));
    return {
      json: tunnelDesignToJson(a.design),
      area: faceArea(a.design),
      volume: a.volume,
      totalCharge: a.totalCharge,
      powderFactor: a.powderFactor,
      maxChargePerDelay: a.maxChargePerDelay,
      chargedHoles: a.chargedHoles,
      unchargedHoles: a.unchargedHoles,
      delaysWithoutTime: a.delaysWithoutTime,
      steps: a.steps.map((s) => [s.delayNumber, s.timeMs, s.holes, s.charge]),
      issues: a.issues.map((i) => ({ message: i.message, holes: i.holes.size })),
      groups: a.groups.map((g) => ({
        name: g.name,
        zone: g.zone,
        delayNumber: g.load.delayNumber,
        chargePerHole: g.chargePerHole,
        unchargedLength: g.unchargedLength,
        burden: measure(g.burden),
        spacing: measure(g.spacing),
        holes: g.holes.map((h) => [h.x, h.y, h.endX, h.depth, h.length, h.charged]),
      })),
    };
  },
};

describe('matches the mobile app', () => {
  test.each(Object.keys(golden))('%s', (kind) => {
    const cases = golden[kind]!;
    expect(cases.length).toBeGreaterThan(50);
    cases.forEach(({ input, ...expected }, i) => {
      expectSame(
        attempt(() => computations[kind]!(input)),
        expected,
        `${kind}[${i}]`,
      );
    });
  });
});
