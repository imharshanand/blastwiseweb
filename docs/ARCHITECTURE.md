# Architecture

A static single-page site. It is built once and can be served by any file host.

## Stack

| Choice                  | Why                                                                         |
| ----------------------- | --------------------------------------------------------------------------- |
| TypeScript, React       | Widely known, and a good fit for forms and drawings that update as you type |
| Vite                    | Builds plain files, so no server is needed yet                              |
| React Router            | A real address for every page                                               |
| Zustand                 | Small shared state for open and saved designs                               |
| Canvas                  | The same drawing code serves the screen, PNG, GIF and PDF                   |
| jsPDF, gifenc           | Make reports and animations in the browser, without uploading a design      |
| vite-plugin-pwa         | Works offline, for sites without a signal                                   |
| Vitest, Playwright, axe | Test the maths, the built site and its accessibility                        |

Flutter's web output was the alternative. It would have reused the app's code, but
it downloads more, draws its own text and controls, and is harder for search
engines and screen readers. The cost of this choice is a second copy of the maths,
which the [reference answers](../tools/golden/README.md) keep equal.

## Folders

| Folder           | Contents                                                                 |
| ---------------- | ------------------------------------------------------------------------ |
| `src/core`       | All engineering maths. No React, browser or network code                 |
| `src/shared`     | Fields, drawing, exports and saved designs used by several features      |
| `src/features/*` | One folder per feature                                                   |
| `src/app`        | Pages, navigation and the disclaimer; the only place that joins features |
| `tools/golden`   | Reference answers from the mobile app                                    |
| `e2e`            | Browser tests                                                            |

## Rules

1. **Maths goes in `src/core` with tests, never in components.**
2. **Every design is validated by `src/core`.** Analysis only accepts the result
   of `createBenchDesign` or `createTunnelDesign`. Typed values, saved files and,
   later, server and AI output all take that path.
3. **Drawings come from computed data**, never the other way round.
4. **The site works offline.** Online features are additions and must fail without
   breaking calculators, layouts or tables.
5. **No secrets in this repository's site.** Everything shipped to a browser can
   be read. Keys and private prompts belong on a server.
6. Features do not import each other. ESLint enforces this and rule 1's
   boundaries.
7. A formula or reference value changes only with a source, recorded in
   [ENGINEERING.md](ENGINEERING.md).

## Saved designs

`DesignStore` in `src/shared/designs.ts` is the only code that knows where designs
are kept. Today that is the browser, so clearing site data deletes them; exported
files are the backup. The file format is the mobile app's. Raise `version` when
its meaning changes, and keep reading older versions.

## Growing

These are the intended next steps. None of them is built.

**Login and online storage.** Add a server with an API, and a `DesignStore` that
calls it. Screens need no change because the interface is already asynchronous.

- Keep the site usable without an account, and offer to copy browser designs into
  a new account.
- Prefer an established login service and secure, HTTP-only cookies over tokens in
  browser storage.
- Check on the server that a design belongs to the user on every request, and
  validate it there with the same `src/core`, which also runs in Node.
- Decide what happens when a design is edited on two devices or offline.
- Add the API's address to `connect-src` in `vite.config.ts`, and publish a
  privacy notice.

**AI layouts.** The AI produces data, not pictures:

    prompt → server → language model → design JSON
           → validation and checks in src/core → the site draws it
           → an engineer reviews it

The server holds the model key and prompts, and limits use and cost per user. AI
results need a visible label and must never skip validation.

**One set of maths.** If the server also calculates, `src/core` can move into a
package shared by both. Do that when there is a second user, not before.
