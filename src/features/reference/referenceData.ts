import {
  mineOwnedLimits,
  notMineOwnedLimits,
  vibrationColumns,
  vibrationSource,
} from '../../shared/vibrationLimits';

export const referenceCategories = {
  regulation: 'Regulations and guidelines',
  explosive: 'Explosives',
  initiation: 'Initiation systems',
};

export interface ReferenceSection {
  readonly title?: string;
  /** Column headings. Without them, `rows` is a plain list of points. */
  readonly columns?: readonly string[];
  readonly rows: readonly (readonly string[])[];
  /** The document the values come from, when known. */
  readonly source?: string;
  /** A known problem or limit with the data. */
  readonly note?: string;
}

export interface ReferenceTopic {
  readonly id: string;
  readonly category: keyof typeof referenceCategories;
  readonly title: string;
  readonly sections: readonly ReferenceSection[];
}

/**
 * Every reference table. docs/ENGINEERING.md records which ones have been
 * checked, and against what. Doubts the reader must know about go in `note`.
 */
export const referenceTopics: readonly ReferenceTopic[] = [
  {
    id: 'ground-vibration',
    category: 'regulation',
    title: 'Ground vibration limits',
    sections: [
      {
        title: 'Structures not owned by the mine: PPV in mm/s',
        columns: vibrationColumns,
        rows: notMineOwnedLimits,
        source: vibrationSource,
      },
      {
        title: 'Mine-owned structures with a limited life: PPV in mm/s',
        columns: vibrationColumns,
        rows: mineOwnedLimits,
        source: vibrationSource,
      },
    ],
  },
  {
    id: 'air-overpressure',
    category: 'regulation',
    title: 'Air overpressure effects',
    sections: [
      {
        title: 'Safe maximum at homes',
        columns: ['Measuring system', 'dB (peak)'],
        rows: [
          ['0.1 Hz high-pass', '134'],
          ['2 Hz high-pass', '133'],
          ['5 or 6 Hz high-pass', '129'],
          ['C-weighted, slow', '105'],
        ],
        source: 'US Bureau of Mines RI 8485 (1980)',
        note: 'US values, not an Indian limit. C-weighted applies to events up to 2 seconds.',
      },
      {
        title: 'Typical effects',
        columns: ['Effect', 'dB', 'kPa'],
        rows: [
          ['All windows break', '177', '14.00'],
          ['Most windows break', '170', '6.00'],
          ['Some windows break', '150', '0.63'],
          ['Some plate glass windows may break and rattle', '140', '0.20'],
          ['Older USBM interim limit', '136', '0.13'],
          ['Complaints likely', '126', '0.04'],
        ],
        source: 'US Bureau of Mines',
        note: 'Approximate, and not confirmed against the original report. Do not design to 136 dB: use the lower safe values above.',
      },
    ],
  },
  {
    id: 'underground-vibration',
    category: 'regulation',
    title: 'Underground vibration limits',
    sections: [
      {
        title: 'Roof, measured at gallery junctions',
        columns: ['RMR of roof rock', 'Threshold PPV (mm/s)'],
        rows: [
          ['20–30', '50'],
          ['30–40', '50–70'],
          ['40–50', '70–100'],
          ['50–60', '100–120'],
          ['60–80', '120'],
        ],
        source: 'DGMS (Tech) (S&T) Circular No. 06 of 2007, dated 28/05/2007',
      },
      {
        title: 'Pillars',
        columns: ['RMR of roof rock', 'Threshold PPV (mm/s)'],
        rows: [
          ['20–30', '20'],
          ['30–40', '20–30'],
          ['40–50', '30–40'],
          ['50–60', '40–50'],
          ['60–80', '50'],
        ],
        source: 'DGMS (Tech) (S&T) Circular No. 06 of 2007, dated 28/05/2007',
      },
    ],
  },
  {
    id: 'rock-damage',
    category: 'regulation',
    title: 'Rock damage thresholds',
    sections: [
      {
        columns: ['Rock mass quality (Q)', 'Threshold PPV (mm/s)'],
        rows: [
          ['Poor to fair', '232–450'],
          ['Fair to good', '450–1410'],
          ['Good to very good', '> 1400'],
        ],
        source: 'CSIR-CIMFR Report on Investigation No. CLP/59/2015-16, January 2016',
        note: 'The upper two ranges overlap (1400 and 1410). Confirm against the report.',
      },
    ],
  },
  {
    id: 'permitted-explosive-rules',
    category: 'regulation',
    title: 'Permitted explosive rules',
    sections: [
      {
        title: 'Coal mines: maximum charge per shot hole',
        columns: ['Explosive type', 'Mine and use', 'Charge (g)'],
        rows: [
          ['P2', 'Degree I, cut face', '790'],
          ['P3', 'Degree I, II and III, cut face', '1000'],
          ['P5', 'Degree I, blasting off the solid', '1000'],
          ['P5', 'Degree II and III, blasting off the solid', '565'],
        ],
        source: 'DGMS',
        note: 'The first row is in doubt: other published copies of this table give P1, 800 g. Confirm all values with DGMS.',
      },
      {
        title: 'Coal mines: explosive type by gassiness of the seam',
        columns: ['Degree', 'Gas emission', 'Permitted types'],
        rows: [
          [
            'I',
            'Up to 0.1% gas in the general body of air, and up to 1 m³ per tonne of coal',
            'P1, P3, P5',
          ],
          [
            'II',
            'More than 0.1% gas in the general body of air, or more than 1 and up to 10 m³ per tonne of coal',
            'P3, P5',
          ],
          ['III', 'More than 10 m³ per tonne of coal', 'P3, P5'],
        ],
        source: 'Degrees: Coal Mines Regulations 2017, Regulation 2. Permitted types: DGMS',
        note: 'The permitted types are not confirmed against a DGMS document.',
      },
    ],
  },
  {
    id: 'hot-strata',
    category: 'regulation',
    title: 'Blasting in hot strata',
    sections: [
      {
        title: 'Fire areas in opencast coal mines',
        rows: [
          [
            '1. Work under the direct supervision of the assistant manager in charge of blasting, with people trained for fire areas only.',
          ],
          ['2. Use only slurry or emulsion explosives.'],
          [
            '3. Fire with detonating cord down the hole. In overburden benches immediately above coal seams and in other fiery areas, attach the detonator to the cord at the surface, never inside the hole.',
          ],
          [
            '4. Measure the temperature inside every hole before filling it with water. Do not charge a hole that is hotter than 80 °C. Record each reading.',
          ],
          [
            '5. Keep all holes filled with water. Do not charge a hole crossed by cracks unless it is lined with a pipe as the order specifies and filled with water. Seal cracks at the bottom with bentonite or another effective material.',
          ],
          [
            '6. Do not lay detonating cord on hot ground without protecting it from the hot strata.',
          ],
          ['7. Load the hottest holes last. Fill uncharged holes with water or sandy material.'],
          ['8. Do not stem with carbonaceous material.'],
          ['9. Finish charging and firing the round within 2 hours.'],
          ['10. Monitor carbon monoxide while charging. Withdraw everyone if it is above 50 ppm.'],
          ['11. Keep water spraying and quenching ready at the site.'],
          ['12. Do not leave charged holes sleeping.'],
          [
            '13. In benches of a fiery coal seam, do not use PETN/TNT cast boosters to initiate non-cap-sensitive slurry or emulsion.',
          ],
          [
            '14. Use only explosives, cast boosters, detonators and detonating cord tested by an approved laboratory for temperature and impact sensitivity.',
          ],
        ],
        source:
          'DGMS order G.S.R. 986(E), 1 October 2018, under Regulation 202 of the Coal Mines Regulations 2017',
        note: 'This is a summary. Read the full order, which has more rules for blasting over underground workings.',
      },
    ],
  },
  {
    id: 'anfo',
    category: 'explosive',
    title: 'ANFO',
    sections: [
      {
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Ammonium nitrate', '94.0–94.3%'],
          ['Fuel oil', '5.7–6.0%'],
          ['Density', '0.8 ± 0.2 g/cc'],
          ['Velocity of detonation', '> 2000 m/s'],
          ['Porosity', '18–20%'],
          ['Oil absorption', '7–9%'],
        ],
      },
    ],
  },
  {
    id: 'bulk-explosive',
    category: 'explosive',
    title: 'Bulk explosive',
    sections: [
      {
        title: 'Matrix',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.4 g/cc'],
          ['Booster sensitivity test', 'Fail'],
          ['Viscosity', '80000 ± 10000 cps'],
        ],
        note: 'The density tolerance is unconfirmed. Check the manufacturer datasheet.',
      },
      {
        title: 'Gassed emulsion',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.05–1.20 g/cc'],
          ['Velocity of detonation', '4000 ± 500 m/s'],
          ['Density after 24 h in water', '1.05–1.20 g/cc'],
          ['Velocity of detonation after 24 h in water', '4000 ± 500 m/s'],
          ['Booster sensitivity test', 'Pass'],
          ['Water content', '15–18%'],
        ],
      },
    ],
  },
  {
    id: 'large-diameter',
    category: 'explosive',
    title: 'Large-diameter explosive',
    sections: [
      {
        title: 'Prime, slurry (83 or 125 mm)',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.15 ± 0.10 g/cc'],
          ['Velocity of detonation', '4200 ± 500 m/s'],
          ['Air gap sensitivity', '10 cm'],
          ['Cap/booster sensitivity test', 'Pass'],
        ],
      },
      {
        title: 'Column, slurry (83 or 125 mm)',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.15 ± 0.10 g/cc'],
          ['Velocity of detonation', '3800 ± 500 m/s'],
          ['Air gap sensitivity', '10 cm'],
          ['Cap sensitivity test', 'Fail'],
        ],
      },
      {
        title: 'Prime, emulsion (83 or 125 mm)',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.15 ± 0.05 g/cc'],
          ['Velocity of detonation', '4500 ± 500 m/s'],
          ['Air gap sensitivity', '10 cm'],
          ['Cap/booster sensitivity test', 'Pass'],
        ],
      },
      {
        title: 'Column, emulsion (83 or 125 mm)',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.15 ± 0.05 g/cc'],
          ['Velocity of detonation', '4000 ± 500 m/s'],
          ['Air gap sensitivity', '10 cm'],
          ['Cap sensitivity test', 'Fail'],
        ],
      },
    ],
  },
  {
    id: 'cast-booster',
    category: 'explosive',
    title: 'Cast booster',
    sections: [
      {
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.5–1.6 g/cc'],
          ['Velocity of detonation', '6000–7000 m/s'],
          ['Cap sensitivity test', 'Pass'],
        ],
      },
    ],
  },
  {
    id: 'emulsion-booster',
    category: 'explosive',
    title: 'Emulsion booster',
    sections: [
      {
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Density', '1.2 ± 0.05 g/cc'],
          ['Velocity of detonation', '5200 ± 500 m/s'],
          ['Cap sensitivity test', 'Pass'],
        ],
      },
    ],
  },
  {
    id: 'permitted-explosive',
    category: 'explosive',
    title: 'Permitted explosive',
    sections: [
      {
        title: 'Type P1',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Air gap sensitivity, unconfined, full cartridge', 'At least 2 cm in all 5 trials'],
          ['Velocity of detonation, unconfined', '3800 ± 400 m/s'],
          ['Density', '1.10 ± 0.05 g/cc'],
        ],
      },
      {
        title: 'Type P5',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Air gap sensitivity, unconfined, full cartridge', 'At least 2 cm in all 5 trials'],
          ['Velocity of detonation, unconfined', '3400 ± 400 m/s'],
          ['Density', '1.10 ± 0.05 g/cc'],
        ],
      },
    ],
  },
  {
    id: 'electric-detonator',
    category: 'initiation',
    title: 'Electric detonator',
    sections: [
      {
        title: 'Short delay',
        columns: ['Delay no.', 'Nominal', 'Acceptable range'],
        rows: [
          ['0', '0 ms', '+10 ms'],
          ['1', '25 ms', '± 10 ms'],
          ['2', '50 ms', '± 10 ms'],
          ['3', '75 ms', '± 10 ms'],
          ['4', '100 ms', '± 10 ms'],
          ['5', '125 ms', '± 10 ms'],
          ['6', '150 ms', '± 10 ms'],
          ['7', '175 ms', '± 10 ms'],
          ['8', '200 ms', '± 10 ms'],
          ['9', '225 ms', '± 10 ms'],
          ['10', '250 ms', '± 10 ms'],
        ],
      },
      {
        title: 'Long delay',
        columns: ['Delay no.', 'Nominal', 'Acceptable range'],
        rows: [
          ['1', '500 ms', '± 10 ms'],
          ['2', '1000 ms', '± 10 ms'],
          ['3', '1500 ms', '± 10 ms'],
          ['4', '2000 ms', '± 10 ms'],
          ['5', '2500 ms', '± 10 ms'],
          ['6', '3000 ms', '± 10 ms'],
          ['7', '3500 ms', '± 10 ms'],
          ['8', '4000 ms', '± 10 ms'],
          ['9', '4500 ms', '± 10 ms'],
          ['10', '5000 ms', '± 10 ms'],
          ['11', '5500 ms', '± 10 ms'],
          ['12', '6000 ms', '± 10 ms'],
          ['13', '6500 ms', '± 10 ms'],
          ['14', '7000 ms', '± 10 ms'],
          ['15', '7500 ms', '± 10 ms'],
          ['16', '8000 ms', '± 10 ms'],
          ['17', '8500 ms', '± 10 ms'],
          ['18', '9000 ms', '± 10 ms'],
          ['19', '9500 ms', '± 10 ms'],
          ['20', '10000 ms', '± 10 ms'],
          ['21', '10500 ms', '± 10 ms'],
        ],
        note: '± 10 ms looks very tight for long-delay detonators. Check the manufacturer datasheet.',
      },
    ],
  },
  {
    id: 'detonating-cord',
    category: 'initiation',
    title: 'Detonating cord and cord relay',
    sections: [
      {
        title: 'Detonating cord, 10 g/m',
        columns: ['Property', 'Acceptable range'],
        rows: [
          ['Diameter', '4.5–5.5 mm'],
          ['Explosive core', '10 ± 0.5 g/m'],
          ['Velocity of detonation', '6500 ± 500 m/s'],
          ['Transmission test', 'Pass'],
        ],
      },
      {
        title: 'Cord relay',
        columns: ['Nominal delay', 'Acceptable range'],
        rows: [
          ['25 ms', '± 5 ms'],
          ['50 ms', '± 5 ms'],
        ],
      },
    ],
  },
  {
    id: 'nonel',
    category: 'initiation',
    title: 'Non-electric (NONEL)',
    sections: [
      {
        title: 'Down the hole (DTH)',
        columns: ['Nominal delay', 'Acceptable range'],
        rows: [
          ['200 ms', '± 10 ms'],
          ['225 ms', '± 10 ms'],
          ['250 ms', '± 10 ms'],
          ['400 ms', '± 10 ms'],
          ['450 ms', '± 10 ms'],
        ],
      },
      {
        title: 'Trunk line delay (TLD)',
        columns: ['Nominal delay', 'Acceptable range'],
        rows: [
          ['17 ms', '± 5 ms'],
          ['25 ms', '± 5 ms'],
          ['42 ms', '± 5 ms'],
          ['65 ms', '± 5 ms'],
          ['100 ms', '± 5 ms'],
        ],
      },
    ],
  },
  {
    id: 'electronic-detonator',
    category: 'initiation',
    title: 'Electronic detonator',
    sections: [
      {
        columns: ['Property', 'Value'],
        rows: [
          ['Programmable delay', '0–15,000 ms in 1 ms steps'],
          ['Accuracy', '± 0.01 ms'],
          ['Strength', 'Equivalent to No. 8'],
        ],
        note: '± 0.01 ms is doubtful, as it is far finer than the 1 ms step. It may be a misprint for ± 0.01%. Check the datasheet.',
      },
      {
        rows: [
          ['Each detonator has a unique ID set by the manufacturer.'],
          ['A system needs detonators, a logger, harness wire, a blaster and a blasting key.'],
        ],
      },
    ],
  },
];
/** Whether every word of `query` appears somewhere in the topic. */
export function topicMatches(topic: ReferenceTopic, query: string): boolean {
  const text = [
    topic.title,
    referenceCategories[topic.category],
    ...topic.sections.flatMap((section) => [
      section.title ?? '',
      section.source ?? '',
      ...(section.columns ?? []),
      ...section.rows.flat(),
    ]),
  ]
    .join(' ')
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
