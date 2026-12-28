# Reference answers

`golden.json` holds inputs with the answers that the mobile app's own `blast_core`
package gives, including the messages for input it rejects. `src/core/golden.test.ts`
runs the same inputs through the TypeScript code and compares every value.

The file was last written from the mobile app at commit `23b0807`.

## When to renew it

Whenever `blast_core` changes in the mobile app. The test cannot notice that by
itself: it compares with this file, not with the app.

With the mobile app's folder next to this one, and `flutter pub get` run in it:

```bash
dart --packages=../App-Building/.dart_tool/package_config.json tools/golden/generate.dart tools/golden/golden.json
```

Then run `npm test`, bring `src/core` in line with any difference, and update the
commit above. Never edit `golden.json` by hand.

The inputs are random but repeatable, and about half of them are deliberately
invalid. New features in `blast_core` need new cases in `generate.dart`.
