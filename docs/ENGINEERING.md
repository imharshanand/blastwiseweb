# Engineering notes

What the site calculates, where its values come from, and what is still in doubt.
**A blasting engineer should sign off this page before the site is published.**

These notes come from the mobile app, and so do the formulas and tables. "The app"
below means both. The reviews and checks dated here were made on the mobile app's
code.

## How the site is kept equal to the mobile app

`src/core` is a translation of the app's `blast_core`. It is tested against 1,210
inputs answered by the app's own code: hole charges, volumes, vibration, bench
layouts and tunnel rounds. All match to 12 significant digits, including the
messages for rejected input. See [the reference answers](../tools/golden/README.md).

This shows that the two agree. It does not show that a formula suits a site.

Intended differences:

| Mobile app                                      | Site                                  | Reason                                     |
| ----------------------------------------------- | ------------------------------------- | ------------------------------------------ |
| Drops characters that do not belong in a number | Rejects the entry                     | Otherwise pasting `1e5` would become 15    |
| Bench layouts hold no hole geometry             | Can hold blast design parameters      | They sit beside the pattern they belong to |
| Designs stay on the phone                       | Can be exported and imported as files | Browser storage is easily cleared          |

## Formulas

| Quantity                      | Formula                                                             |
| ----------------------------- | ------------------------------------------------------------------- |
| Rock volume (m³)              | length × width × height                                             |
| Linear charge density (kg/m)  | π × d² × ρ ÷ 4000, d in mm, ρ in g/cc                               |
| Explosive per hole (kg)       | (bench height + subgrade − stemming − deck) × linear charge density |
| Volume per hole (m³)          | burden × spacing × bench height                                     |
| Specific charge (kg/m³)       | explosive per hole ÷ volume per hole                                |
| Rock per hole (t)             | volume per hole × density of rock, in t/m³                          |
| Peak particle velocity (mm/s) | K × (D ÷ √Q)^−b                                                     |

Rock per hole was added to the site on 28 December 2026 and is not in the app. It
follows from the definition of density.

The others were last reviewed on 26 December 2026: each one was derived again from its units, and
the charge formulas matched a separate SI calculation on 100,000 random holes.

## Tunnel rounds

The engineer enters the design. The app positions the holes, adds up and checks;
it does **not** choose burden, spacing, angles, charges or delays. Everything
below is geometry or a definition, not an empirical design rule.

| Quantity                             | Formula                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| Face area of a D-shape (m²)          | width × wall height + π × radius² ÷ 2, radius = width ÷ 2, wall height = height − radius |
| Rock broken (m³)                     | face area × expected pull                                                                |
| Powder factor (kg/m³)                | total explosive ÷ rock broken                                                            |
| Length of an angled hole (m)         | drilled depth ÷ sin(angle to the face)                                                   |
| Sideways reach of an angled hole (m) | drilled depth ÷ tan(angle to the face)                                                   |
| Charge per hole (kg)                 | sum of cartridges × cartridge weight                                                     |
| Maximum charge per delay (kg)        | most explosive firing within one delay window                                            |

- **Shape:** vertical walls and a semicircular arch only.
- **Burden** is measured on the face to the next line of holes: ring to ring on
  the centreline, column to column, row to row. The innermost ring is measured to
  the top cut row, the first cut column to the centreline. In the V-cut the real
  burden changes with depth.
- **Spacing** is the straight distance between neighbouring charged holes.
- **Hole distance check:** shortest distance between two hole centrelines over
  their whole length, so holes that meet underground are found. The limit is the
  user's; there is no built-in value. Drilling deviation is not included.
- **Look-out is not modelled.** Apart from the V-cut, holes go straight in from
  the profile line. Contour holes drilled with look-out end outside it.
- **Delays:** holes sharing a delay number count as simultaneous. Times come from
  the user. Until every time is entered, overlaps are not checked, the app says
  so, and the maximum charge is only the largest single delay number.
- **Cartridges** must fit the hole and leave some of it uncharged. Whether that
  length is enough stemming is not judged.
- Limits of 40 m face size, 10 m depth and 30° catch typing mistakes. They are not
  engineering limits.
- The example round is invented and labelled so.

Checked on 28 December 2026: area against counting grid points; charges, maximum
per delay and hole distances against separate calculations on random rounds. An
expert has not reviewed this section.

## Assumptions and limits

**Charge and volume**

- Vertical holes with one explosive. Boosters are not included.
- Density above 2.5 g/cc is rejected. This catches unit mistakes and is not an
  engineering limit: 1150 kg/m³ typed as g/cc would give 9032 kg/m.

**Vibration**

- K and b must be fitted for the site in mm/s, m and kg. Best-fit constants give
  the average blast; the upper 95% line is the usual choice for checking a limit
  ([OSMRE BIVDEP](https://www.osmre.gov/sites/default/files/inline-files/OSMRE_BIVDEP%202.0%20Documentation.pdf)
  plots both).

**Bench charge and vibration**

- Maximum charge per delay = charge per hole × the most holes firing within one
  delay window. Every hole is assumed to have the same charge.
- Vibration uses the formula above with that charge and the distance from the
  nearest hole to the structure. It is only shown once charge, distance, K and b
  are all entered. No K or b is built in.
- "Within your limit" compares the prediction with the limit and nothing more.
  With best-fit constants about half of blasts exceed the prediction; the app and
  the report say so.
- Limits come from the user or from the ground vibration table below. The user
  picks the structure and frequency; the app does not predict frequency.

**Bench layouts**

- A starting corner sets where row 1, hole 1 is drawn. It does not change any
  firing time or overlap.
- Starting from the middle gives a V pattern: time = row start + holes from the
  middle × delay within rows. With an even number of holes, the left one of the
  middle two fires first.
- In a plain V, matching holes on the two sides fire together and are reported as
  overlaps. The optional extra delay adds a fixed time to every hole on the right
  side. The app does not suggest a value.
- The app does not know where the free face is, so the user must pick the start
  that suits it.

Checked on 28 December 2026: firing times matched a separate hole-by-hole count
on 3,000 random layouts. An expert has not reviewed the V pattern.

**Overlap check**

- It uses nominal times. Real detonators scatter; pyrotechnic delays can overlap
  even when nominal times do not.
- Holes overlap when they fire less than the delay window apart. Exactly the
  window apart is not an overlap.
- The window is the user's choice, 8 ms by default. US rules count the charge in
  any 8 ms period ([30 CFR 816.67](https://www.law.cornell.edu/cfr/text/30/816.67)).
- It assumes one firing time per hole (no separately delayed decks).

## Reference tables: what was checked

| Table                        | Result                                                                                                                                                               | Source                                                                                                                                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ground vibration             | Matches two copies; original circular not seen                                                                                                                       | [CMPDI SOP](https://www.cmpdi.co.in/sites/default/files/2022-11/SOP%20FOR%20CONTROLLED%20BLASTING.pdf), [Deeptec](https://www.deeptec.in/uploads/4/8/4/4/4844325/vibration_limits_as_per_dgms.pdf) |
| Underground vibration        | Matches; date is 28 May 2007                                                                                                                                         | [Circular 06 of 2007](https://elibrarywcl.wordpress.com/wp-content/uploads/2015/02/dgms-tech-circular-no-06-of-2007-blast-induced-vibration.pdf)                                                   |
| Hot strata                   | **Corrected.** The old text allowed cooling a hole above 80 °C with water and then charging it. The order measures before water and forbids charging                 | [G.S.R. 986(E), p. 88](https://www.dgms.gov.in/writereaddata/UploadFile/GAZETTE_NOTIFICATIONS_03072024.pdf)                                                                                        |
| Degree of gassiness          | **Corrected.** Degree II is more than 0.1% gas _or_ more than 1 m³/t; the old text said "and"                                                                        | [CMR 2017, Reg. 2](https://www.dgms.gov.in/writereaddata/UploadFile/CoalMinesRegulation2017.pdf)                                                                                                   |
| Air overpressure             | **Corrected.** Safe levels of 134/133/129/105 dB added; 126 dB is 0.04 kPa, not 0.05 (0.05 kPa would be 128 dB, so the dB figure may be the misprint)                | [RI 8485](https://www.resolutionmineeis.us/sites/default/files/references/siskind-et-al-1980.pdf)                                                                                                  |
| Maximum charge per shot hole | 1000 g and 565 g for P5 match a secondary copy, which also expands "BOS" as solid blasting. It gives P1, 800 g where ours says P2, 790 g. Left unchanged and flagged | [Mining Technology](http://miningtechnology1.blogspot.com/2017/05/solid-blasting.html)                                                                                                             |

A draft to replace the Coal Mines Regulations 2017 was published in January 2026.
No final version was found; check before release.

## Still unconfirmed

- Everything under Explosives and Initiation systems. Check manufacturer
  datasheets.
- Rock-damage thresholds; the ranges also overlap at 1400/1410 mm/s.
- Bulk explosive matrix density was given as 1.4 ± 2 g/cc (impossible); the
  tolerance is left out.
- ± 10 ms for long-delay electric detonators looks too tight.
- ± 0.01 ms for electronic detonators may be a misprint for ± 0.01%.
- The original numbering skipped Table 7, so a table may be missing.

## Differences from the 2019 app

The formulas and tables came from an earlier app made in 2019. Its results differ
from this one on purpose:

| 2019 behaviour                                              | Now                                     | Reason                                                              |
| ----------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------- |
| Overlap check skipped holes firing at exactly the same time | Flagged                                 | Simultaneous holes are the largest combined charge                  |
| Overlap check skipped holes in the same row or same column  | Flagged                                 | They add to the charge per delay like any others                    |
| Volume used bench height − subgrade                         | Uses bench height                       | Subgrade is below the floor and is not broken rock                  |
| Specific charge left the subgrade's explosive out           | Included                                | "Charge per hole" already included it, so the two outputs disagreed |
| Impossible input could give a negative charge               | Rejected with a reason                  |                                                                     |
| Hole diameter was asked for but unused                      | Explosive diameter must fit in the hole |                                                                     |

Example: 10 m bench, 1 m subgrade, 3 m stemming, 3 × 4 m pattern, 100 mm
explosive at 1 g/cc. The 2019 app gave 108 m³ and 0.5090 kg/m³. This app gives
120 m³ and 0.5236 kg/m³.
