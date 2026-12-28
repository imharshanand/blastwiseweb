# BlastWise for the web

Rock-blasting calculators, bench and tunnel layouts, and reference tables in the
browser. It does what the BlastWise mobile app does, and gives the same answers.

**Safety-critical.** Results are estimates for trained, authorised people. A
qualified blasting engineer must check every design.

## What it does

- Calculators: blast design, rock volume, linear charge density, ground vibration
- Bench layouts: blast design parameters, firing order, overlaps, charge per delay, predicted vibration
- Tunnel rounds: V-cut in a D-shaped tunnel, hole distances, charges, delays
- Reference tables with their sources and known doubts
- Reports (PDF, print), pictures (PNG) and animations (GIF)
- Saved designs, kept in the browser, with files that can be moved elsewhere
- Works offline after the first visit and can be installed

There is no server and no account. Nothing typed leaves the browser.

## Run it

Needs Node 24 or later.

```bash
npm ci
npm run dev
```

| Command            | What it does                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`    | Format, lint, types, unit tests and build. Run it before every commit                                                                         |
| `npm run test:e2e` | Tests the built site in a browser. First run `npx playwright install chromium`, or set `PLAYWRIGHT_CHANNEL=chrome` to use the Chrome you have |
| `npm run format`   | Fixes formatting                                                                                                                              |
| `npm run build`    | Writes the site to `dist/`                                                                                                                    |

## Read next

- [Architecture](docs/ARCHITECTURE.md): how the code is arranged, and how login,
  online storage and AI fit in later
- [Engineering notes](docs/ENGINEERING.md): formulas, sources and open doubts
- [Deployment](docs/DEPLOYMENT.md): GitHub Pages now, another host later
- [Reference answers](tools/golden/README.md): how the maths is kept equal to the
  mobile app
