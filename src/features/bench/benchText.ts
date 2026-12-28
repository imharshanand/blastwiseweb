import type { BenchAnalysis, StartPoint } from '../../core';
import { exact, kilograms } from '../../shared/format';

export const startNames: Record<StartPoint, string> = {
  topLeft: 'top left',
  topMiddle: 'top middle',
  topRight: 'top right',
  bottomLeft: 'bottom left',
  bottomMiddle: 'bottom middle',
  bottomRight: 'bottom right',
};

export const vibrationNote =
  'With best-fit K and b, about half of blasts exceed the prediction. To check a limit, use constants from the upper 95% line.';

export const overlapText = ({ delays }: BenchAnalysis) =>
  delays.overlappingHoles.length === 0
    ? `No holes overlap within ${delays.plan.delayWindow} ms`
    : `${delays.overlappingHoles.length} of ${delays.holes.length} holes overlap ` +
      `within ${delays.plan.delayWindow} ms`;

/** Null until the charge per hole is known. */
export const chargeText = ({ maxChargePerDelay, totalCharge }: BenchAnalysis) =>
  maxChargePerDelay === null || totalCharge === null
    ? null
    : `Maximum ${kilograms(maxChargePerDelay)} per delay, ${kilograms(totalCharge)} in total.`;

/** Null until vibration can be predicted. */
export function vibrationText({ peakVelocity, exceedsLimit, design }: BenchAnalysis) {
  if (peakVelocity === null) return null;
  const verdict =
    design.velocityLimit === null
      ? '. No limit entered'
      : `, ${exceedsLimit ? 'above' : 'within'} your limit of ${exact(design.velocityLimit)} mm/s`;
  return (
    `Predicted vibration ${millimetresPerSecond(peakVelocity)} at ` +
    `${exact(design.distance!)} m${verdict}.`
  );
}

export const millimetresPerSecond = (value: number) =>
  `${value < 0.1 ? value.toPrecision(2) : value.toFixed(2)} mm/s`;
