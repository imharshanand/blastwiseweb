/**
 * The ground vibration limits used by the reference table and the bench layout,
 * kept in one place so that they cannot disagree. docs/ENGINEERING.md records
 * how they were checked.
 */
export const vibrationSource = 'DGMS Technical Circular No. 7, dated 29/08/1997';
export const vibrationColumns = ['Structure', '< 8 Hz', '8–25 Hz', '> 25 Hz'];

/** PPV in mm/s, in the order of `vibrationColumns`. */
export const notMineOwnedLimits = [
  ['Domestic houses (kuchcha, brick and cement)', '5', '10', '15'],
  ['Industrial buildings', '10', '20', '25'],
  ['Historical or sensitive structures', '2', '5', '10'],
];
export const mineOwnedLimits = [
  ['Domestic houses', '10', '15', '25'],
  ['Industrial buildings', '15', '25', '50'],
];
