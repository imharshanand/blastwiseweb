import { readFile } from 'node:fs/promises';

import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

/** Fails a test when the page reports an error, including blocked content. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

async function open(page: Page, path: string) {
  await page.addInitScript(() => localStorage.setItem('blastwise.disclaimer', '1'));
  await page.goto(path);
}

/** Downloads through the export menu and returns the file. */
async function exported(page: Page, item: string) {
  await page.getByRole('button', { name: 'Export' }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: item }).click(),
  ]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

test('tools ask for the disclaimer once and keep the address', async ({ page }) => {
  await page.goto('calculators/vibration');
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
  await page.getByRole('button', { name: 'I understand and agree' }).click();
  await expect(page.getByRole('heading', { name: 'Vibration prediction' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Vibration prediction' })).toBeVisible();
});

test('a calculator follows its inputs and explains wrong ones', async ({ page }) => {
  await open(page, 'calculators/linear-charge-density');
  const result = page.getByRole('status', { name: 'Result' });
  await page.getByLabel('Explosive diameter').fill('100');
  await page.getByLabel('Explosive density').fill('1,15');
  await expect(page.getByLabel('Explosive density')).toHaveValue('1.15');
  await expect(result).toContainText('9.0321 kg/m');
  await page.getByLabel('Explosive density').fill('1150');
  await expect(result).toContainText('Enter it in g/cc');
  await page.getByLabel('Explosive density').fill('-1');
  await expect(page.getByText('Enter a valid number')).toBeVisible();
  await expect(result).toContainText('Fill in the values');
});

test('bench: design, limit, save, reopen, change and export', async ({ page }) => {
  await open(page, 'layout/bench');
  await page.getByRole('button', { name: 'Try an example' }).click();
  // Rows 2 and 3 are too close: 107 and 110 ms, 124 and 127 ms.
  await expect(page.getByText('4 of 18 holes overlap within 8 ms')).toBeVisible();

  await page.getByLabel('Charge per hole').fill('50');
  await page.getByLabel('Distance to the nearest structure').fill('200');
  await page.getByLabel('Site constant K').fill('1000');
  await page.getByLabel('Site constant b').fill('1.6');
  await page.getByRole('button', { name: 'Pick a DGMS limit' }).click();
  await page
    .getByRole('dialog')
    .getByRole('group', { name: 'Historical' })
    .getByRole('button')
    .first()
    .click();
  // Two holes overlap, so Q is 100 kg: 1000 × (200 ÷ √100)^−1.6
  await expect(page.getByText('8.29 mm/s at 200 m, above your limit of 2 mm/s')).toBeVisible();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByLabel('Name').fill('North wall');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved “North wall”.')).toBeVisible();

  await page.reload();
  await page.getByRole('link', { name: 'Saved designs' }).click();
  await page
    .getByRole('button', { name: /North wall/ })
    .first()
    .click();
  await expect(page.getByLabel('Vibration limit')).toHaveValue('2');

  await page.getByRole('textbox', { name: 'Delay within rows' }).fill('0');
  await expect(page.getByText('18 of 18 holes overlap within 8 ms')).toBeVisible();
  await expect(page.getByText('(changes not saved)')).toBeVisible();

  const report = await exported(page, 'Download report (PDF)');
  expect(report.name).toMatch(/^blastwise-bench-.*\.pdf$/);
  expect(report.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  const picture = await exported(page, 'Download picture (PNG)');
  expect(picture.bytes.subarray(1, 4).toString()).toBe('PNG');
  const animation = await exported(page, 'Download animation (GIF)');
  expect(animation.bytes.subarray(0, 6).toString()).toBe('GIF89a');
});

test('bench: blast design parameters come first, feed the charge and are saved', async ({
  page,
}) => {
  await open(page, 'layout/bench');
  await expect(page.locator('.designer-inputs h2')).toHaveText([
    'Blast design parameters',
    'Linear charge density',
    'Explosive per hole',
    'Volume of rock',
    'Density of rock',
    'Specific charge factor',
    'Pattern',
    'Start firing from',
    'Delay between rows',
    'Timing check',
    'Charge and vibration (optional)',
  ]);
  await page.getByRole('button', { name: 'Try an example' }).click();
  const values = {
    'Hole diameter': '115',
    'Explosive diameter': '100',
    'Explosive density': '1.2',
    Burden: '3',
    Spacing: '4',
    'Bench height': '10',
    Subgrade: '1',
    Deck: '0.5',
    Stemming: '2.5',
    'Density of rock': '2.5',
  };
  for (const [label, value] of Object.entries(values)) await page.getByLabel(label).fill(value);
  for (const result of ['11 m', '9.425 kg/m', '75.398 kg', '120 m³', '300 t', '0.628 kg/m³']) {
    await expect(page.getByText(result, { exact: true })).toBeVisible();
  }
  await page.getByLabel('Subgrade').fill('1m');
  await expect(page.getByRole('button', { name: /^Use .* kg/ })).toHaveCount(0);
  await page.getByLabel('Subgrade').fill('1');
  await page.getByRole('button', { name: 'Use 75.398 kg' }).click();
  await expect(page.getByLabel('Charge per hole')).toHaveValue('75.398');
  const report = await exported(page, 'Download report (PDF)');
  expect(report.bytes.subarray(0, 5).toString()).toBe('%PDF-');

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByLabel('Name').fill('South wall');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await page.getByRole('link', { name: 'Saved designs' }).click();
  await page
    .getByRole('button', { name: /South wall/ })
    .first()
    .click();
  await expect(page.getByLabel('Density of rock')).toHaveValue('2.5');
});

test('bench: clicking a hole describes it, and playback ends at rest', async ({ page }) => {
  await open(page, 'layout/bench');
  await page.getByRole('button', { name: 'Try an example' }).click();
  const drawing = page.getByRole('img', { name: /Hole layout/ });
  await drawing.scrollIntoViewIfNeeded();
  const box = (await drawing.boundingBox())!;
  const scale = Math.min(1.5, (box.width - 32) / 372, (box.height - 32) / 192);
  // Row 1, hole 2 is at (120, 22) of a 372 × 192 drawing, which is centred.
  await drawing.click({
    position: {
      x: box.width / 2 + (120 - 186) * scale,
      y: box.height / 2 + (22 - 96) * scale,
    },
  });
  await expect(page.getByText('Row 1, hole 2 fires at 17 ms. No overlap.')).toBeVisible();
  await page.getByRole('button', { name: 'Play in slow motion' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play in slow motion' })).toBeVisible({
    timeout: 8000,
  });
  await expect(page.getByLabel('Blast time')).toHaveAttribute('aria-valuetext', '192 ms');
});

test('tunnel: example, checks, results and report', async ({ page }) => {
  await open(page, 'layout/tunnel');
  await page.getByRole('button', { name: 'Try an example' }).click();
  await expect(page.getByText('Hole positions pass; delays not checked')).toBeVisible();
  await page.getByLabel('Closest allowed holes').fill('0.5');
  await expect(page.getByText(/problems? found/)).toBeVisible();
  await page.getByRole('button', { name: 'Results' }).click();
  await expect(page.getByText('Your limit is 500 mm.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Cut section' }).click();
  const report = await exported(page, 'Download report (PDF)');
  expect(report.bytes.length).toBeGreaterThan(50_000);
});

test('designs: download, delete and import again', async ({ page }) => {
  await open(page, 'layout/tunnel');
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByLabel('Name').fill('Adit');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await page.getByRole('link', { name: 'Saved designs' }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download' }).click(),
  ]);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Nothing saved yet.')).toBeVisible();

  const picker = page.locator('input[type=file]');
  await picker.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":1}'),
  });
  await expect(page.getByText('bad.json: Not a BlastWise design.')).toBeVisible();
  await picker.setInputFiles({
    name: 'Adit.blastwise.json',
    mimeType: 'application/json',
    buffer: await readFile(await file.path()),
  });
  await expect(page.getByText('Imported 1 design.')).toBeVisible();
  await expect(page.getByText(/Tunnel example/)).toBeVisible();
});

test('reference tables can be searched', async ({ page }) => {
  await open(page, 'reference');
  await page.getByRole('searchbox').fill('kuchcha');
  await page.getByRole('link', { name: 'Ground vibration limits' }).click();
  await expect(page.getByRole('table').first()).toContainText('Domestic houses');
});

test('works without a connection after the first visit', async ({ page, context }) => {
  await open(page, '');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.goto('layout/tunnel');
  await page.getByRole('button', { name: 'Try an example' }).click();
  const report = await exported(page, 'Download report (PDF)');
  expect(report.bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no accessibility faults or sideways scrolling (${colorScheme})`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const paths = [
      '',
      'calculators',
      'calculators/design-parameters',
      'layout/bench',
      'layout/tunnel',
      'designs',
      'reference',
      'reference/ground-vibration',
      'about',
      'nothing-here',
    ];
    for (const path of paths) {
      await open(page, path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const example = page.getByRole('button', { name: 'Try an example' });
      if (path.startsWith('layout')) await example.click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]),
        path,
      ).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}
