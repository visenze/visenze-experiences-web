import { defineConfig, devices } from '@playwright/test';
import { WIDGET_NAMES } from './widgets';

// Which tests run:
//  - normal runs: behaviour + accessibility tests against the mocked backend;
//  - E2E_VISUAL=1 (`npm run e2e -- --visual`): only screenshot comparisons (@visual), inside the Playwright Docker image,
//    because fonts differ between machines;
//  - E2E_LIVE=1 (`npm run e2e -- --live`): only real-backend tests (@live), using e2e/credentials.json or E2E_CREDENTIALS;
//  - E2E_API=real (`npm run e2e -- --real`): every behaviour/accessibility test (and the @live ones) against the REAL backend,
//    with the same credentials. Tests that script a backend reply (api.setChatReply / setSearchResults) or fake a failure
//    need the mock, so they are reported as skipped. E2E_API=mock (default) is the normal fully mocked run;
//  - E2E_LIST_ALL=1 (used by the docs generator) lists every test.
const visual = !!process.env['E2E_VISUAL'];
const realAll = process.env['E2E_API'] === 'real';
const live = !!process.env['E2E_LIVE'] || realAll; // the real backend answers (nothing mocked)
const listAll = !!process.env['E2E_LIST_ALL'];
const selection = (): { grep?: RegExp; grepInvert?: RegExp } => {
  if (listAll) return {};
  if (visual) return { grep: /@visual/ };
  if (process.env['E2E_LIVE']) return { grep: /@live/ };
  if (realAll) return { grepInvert: /@visual/ };
  return { grepInvert: /@visual|@live/ };
};

export default defineConfig({
  testDir: '.',
  outputDir: '../test-results',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  // Real searches and AI replies (live mode) take longer than the mocked backend.
  timeout: live ? 120_000 : 30_000,
  reporter: [
    process.env['CI'] ? ['github'] : ['list'],
    // HTML report of the last run (`npm run e2e:report`; not auto-opened: that would block scripts).
    ['html', { outputFolder: '../playwright-report', open: 'never' }],
    // Machine-readable results, read by e2e/scripts/history.mjs to archive each run in e2e-history/.
    ['json', { outputFile: '../e2e-history/.latest-results.json' }],
  ],
  ...selection(),

  // Every test keeps a final screenshot, so a passed test can be opened in the report and looked at. Video and trace are kept
  // for failures; `npm run e2e -- --record` (E2E_RECORD=1) keeps them for passed tests too (big: about 0.5 GB for the whole
  // ai-assistant suite). Never for live runs: a trace contains the request URLs, which include the app key.
  use: {
    screenshot: 'on',
    video: process.env['E2E_RECORD'] && !live ? 'on' : 'retain-on-failure',
    trace: process.env['E2E_RECORD'] && !live ? 'on' : 'retain-on-failure',
  },

  // Screenshot baselines: e2e/__screenshots__/<project>/<name>.png (the project name starts with the widget) (no OS suffix: they are only ever made in Docker).
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  expect: {
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.001 },
  },

  // One desktop, one phone and one tablet project per registered widget (e2e/widgets.json); tests live in e2e/<widget>/**/*.e2e.ts (one folder per entry point, one file per category).
  projects: WIDGET_NAMES.flatMap((widget) => [
    { name: widget, testMatch: `${widget}/**/*.e2e.ts`, use: { ...devices['Desktop Chrome'] } },
    { name: `${widget}-mobile`, testMatch: `${widget}/**/*.e2e.ts`, use: { ...devices['Pixel 7'] } },
    // Tablet: iPad-sized screen (810 x 1080, touch) but in Chromium, like the other projects.
    { name: `${widget}-tablet`, testMatch: `${widget}/**/*.e2e.ts`, use: { ...devices['iPad (gen 7)'], defaultBrowserType: 'chromium' } },
  ]),
  globalSetup: './global-setup.ts',
});
