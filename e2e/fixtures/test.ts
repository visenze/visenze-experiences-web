import { test as base, expect } from '@playwright/test';
import { type ApiMock, mockApi, watchRealApi } from './api-mocks';
import { fetchFieldMappings, liveSettings, type LiveSettings } from './credentials';
import { CALLBACK_BRIDGE, type MountOptions, mountWidget } from './load-widget';
import type { WidgetName } from '../widgets';

interface Fixtures {
  /** Which widget this file tests. Set once per file: `test.use({ widget: 'ai-assistant' })`. */
  widget: WidgetName;
  /**
   * Errors a test expects (e.g. a test of a failing backend). Every other page error or `console.error` fails the test.
   * Set per describe/file, several patterns joined with `|`: `test.use({ allowedErrors: /status of 500|Chat reply failed/ })`.
   * (A single RegExp, not an array: Playwright reads an array given to test.use as a [value, options] pair.)
   */
  allowedErrors: RegExp | undefined;
  /** The mocked backend. Configure it (`api.setChatReply(...)`) and assert on what was sent (`api.requestsTo(...)`). */
  api: ApiMock;
  /** Mounts the widget under test on a host page: `await loadWidget({ attrs: { 'data-entry': 'basic' } })`. */
  loadWidget: (options?: MountOptions) => Promise<void>;
  /** Page errors and `console.error` messages so far. Checked automatically when the test ends. */
  consoleErrors: string[];
  /** Calls of the config callbacks named in `loadWidget({ callbacks: [...] })`, in order. */
  callbacks: { name: string; args: unknown[] }[];
  /**
   * Live tests only (`--live`): this widget's real settings and catalog data (`live.testData.pid`, `.query`, ...) from
   * e2e/credentials.json or E2E_CREDENTIALS. A test that uses it is skipped when the widget has no credentials.
   */
  live: LiveSettings;
}

// The real backend answers (nothing mocked): `--live` (only @live tests) or `--real` (every test).
const LIVE = !!process.env['E2E_LIVE'] || process.env['E2E_API'] === 'real';

/** True when this run uses the real backend. A test that cannot (it fakes a failure, scripts a reply) calls `test.skip(REAL_API, 'why')`. */
export const REAL_API = LIVE;

export const test = base.extend<Fixtures>({
  widget: ['ai-assistant', { option: true }],
  allowedErrors: [undefined, { option: true }],

  api: async ({ page }, use, testInfo) => {
    const api = LIVE ? await watchRealApi(page, (reason) => testInfo.skip(true, reason) as never) : await mockApi(page);
    await use(api);
    expect(api.unmocked, 'The widget called backend endpoints that no mock handles: add them to mockApi in e2e/fixtures/api-mocks.ts')
      .toEqual([]);
    expect(api.failed, 'Backend calls failed (live mode)').toEqual([]);
  },

  live: async ({ widget }, use, testInfo) => {
    const settings = liveSettings(widget);
    testInfo.skip(!settings, `No live credentials for ${widget}: add its appKey and placementId to e2e/credentials.json (see credentials.example.json).`);
    await use(settings as LiveSettings);
  },

  callbacks: async ({ page }, use) => {
    const calls: { name: string; args: unknown[] }[] = [];
    await page.exposeFunction(CALLBACK_BRIDGE, (name: string, args: unknown[]) => { calls.push({ name, args }); });
    await use(calls);
  },

  loadWidget: async ({ page, widget, api, callbacks }, use, testInfo) => {
    void api; // the backend must be mocked (or watched, live) before the page loads
    void callbacks; // and the callback bridge exposed
    await use(async (options) => {
      if (!LIVE) {
        return mountWidget(page, widget, options);
      }
      const settings = liveSettings(widget);
      testInfo.skip(!settings, `No credentials for ${widget}: add its appKey and placementId to e2e/credentials.json to run against the real backend.`);
      if (!settings) {
        return undefined;
      }
      const { config, ...appSettings } = settings;
      delete (appSettings as { testData?: unknown }).testData;
      return mountWidget(page, widget, options, { appSettings, fieldMappings: await fetchFieldMappings(settings), config });
    });
  },

  // Auto: runs for every test, and fails it if the page threw or logged an error the test did not allow.
  consoleErrors: [async ({ page, allowedErrors }, use): Promise<void> => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`Uncaught: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(`console.error: ${m.text()}`);
      }
    });
    await use(errors);
    const unexpected = errors.filter((e) => !allowedErrors?.test(e));
    expect(unexpected, 'The page logged errors (allow expected ones with test.use({ allowedErrors: /.../ }))').toEqual([]);
  }, { auto: true }],
});

export { expect };

/** A product id for tests that send one: the made-up `fallback` with the mocked backend, a real catalog product (testData.pid) with the real one. */
export const productId = (fallback: string, widget: WidgetName = 'ai-assistant'): string => (LIVE ? liveSettings(widget)?.testData.pid ?? fallback : fallback);
