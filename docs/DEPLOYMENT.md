# Deployment

## Before the first public release

A published site is public even when the repository is private, and its formulas
and code can be read by anyone.

- [ ] A blasting engineer has signed off [ENGINEERING.md](ENGINEERING.md)
- [ ] The ownership, consent and naming items in the mobile app's `docs/IP.md` are
      settled, including approval from people named on the About page
- [ ] The site has been tried in Firefox and Safari, on a real phone, and printing
      a report has been tried. Automated tests only cover Chromium

## GitHub Pages

Pages needs a public repository or a paid GitHub plan.

1. In the repository, open Settings → Pages and set Source to **GitHub Actions**.
2. Open Actions → Deploy → Run workflow, on `main`.

The workflow runs every check, builds for the address that Pages reports, and
publishes. To go back to an earlier version, revert the commit and deploy again.

Deploying is started by hand on purpose. To publish every change to `main`, add
`push: { branches: [main] }` to `deploy.yml` and remove the `push` trigger from
`ci.yml`, so that the checks do not run twice.

## Another host

`npm run build` writes everything to `dist/`. Any host for static files will do.

- `BASE_PATH` is the folder in the address. Leave it unset on a domain of its own.
  A custom domain on GitHub Pages is handled by the workflow.
- Every page has its own `index.html`. Serve `404.html` with status 404 for the
  rest.
- Files in `assets/` have a fingerprint in their name: cache them for a year. Do
  not cache HTML, `sw.js` or `manifest.webmanifest`.
- GitHub Pages cannot send custom headers, so the content security policy is in
  the page. On a host that can, also send `Strict-Transport-Security`,
  `X-Content-Type-Options: nosniff` and `frame-ancestors 'none'` in
  `Content-Security-Policy`.
- Saved designs belong to one web address. **Moving to a new domain leaves them
  behind**, so tell people to export their designs first.
