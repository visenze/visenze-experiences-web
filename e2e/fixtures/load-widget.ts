import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { fieldMappings } from './api-mocks';
import { WIDGETS, type WidgetName } from '../widgets';

const ROOT = path.resolve(__dirname, '../..');
// src/version.js is CommonJS (`module.exports = '<version>'`).
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
const version: string = (require(path.join(ROOT, 'src/version.js')) as string);

export const HOST_ORIGIN = 'https://shop.test';

export interface MountOptions {
  /** Attributes for the widget container, e.g. `{ 'data-entry': 'prompt-box', 'data-pid': '123' }`. */
  attrs?: Record<string, string>;
  /** Several containers on one page (e.g. different entries sharing a conversation). Overrides `attrs`. */
  elements?: Record<string, string>[];
  /** Extra config deep-merged over the defaults and passed to `initWidget`. */
  config?: Record<string, unknown>;
  /** Extra markup around the widget (host-page content). */
  extraHtml?: string;
  /**
   * Config callbacks to record, e.g. `['onAddToCartToggle']`. Functions cannot travel in the JSON config, so each named
   * callback is wired to the `callbacks` fixture, which lists every call with its arguments.
   */
  callbacks?: string[];
}

/** Name of the page function that forwards widget callbacks to the test (see fixtures/test.ts). */
export const CALLBACK_BRIDGE = '__e2eCallback';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const merge = (a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> => {
  const out = { ...a };
  Object.entries(b).forEach(([k, v]) => { out[k] = isObject(v) && isObject(out[k]) ? merge(out[k] as Record<string, unknown>, v) : v; });
  return out;
};

const escapeAttr = (v: string): string => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const attrsToHtml = (attrs: Record<string, string>): string => Object.entries(attrs).map(([k, v]) => ` ${k}="${escapeAttr(v)}"`).join('');

/**
 * Serves a minimal host page plus the widget's production bundle, then initialises it the way a customer page does:
 * `window.visenzewigmixwidget[wigmix_<type>][version].initWidget(config, fieldMappings)`.
 */
export interface LiveOverrides {
  /** Real appSettings (appKey, placementId, cloud, endpoint) replacing the fake ones. */
  appSettings: Record<string, unknown>;
  fieldMappings: Record<string, string>;
  config?: Record<string, unknown>;
}

export const mountWidget = async (page: Page, widget: WidgetName, options: MountOptions = {}, live?: LiveOverrides): Promise<void> => {
  const entry = WIDGETS[widget];
  const packageName = widget.replaceAll('-', '_');
  const bundlePath = path.join(ROOT, `dist/${packageName}/production.wigmix_${packageName.toLowerCase()}.${version}.js`);
  if (!fs.existsSync(bundlePath)) {
    throw new Error(`Missing bundle ${bundlePath}. Run "npm run build:${widget}" (or unset E2E_SKIP_BUILD).`);
  }
  const base = {
    appSettings: live?.appSettings ?? { appKey: 'e2e-app-key', placementId: '1' },
    displaySettings: { cssSelector: `.${entry.selector}`, productDetails: {} },
    disableAnalytics: true,
  };
  const config = merge(merge(merge(base, (entry as { config?: Record<string, unknown> }).config ?? {}), live?.config ?? {}), options.config ?? {});
  const containers = (options.elements ?? [options.attrs ?? {}]).map((a) => `<div class="${entry.selector}"${attrsToHtml(a)}></div>`).join('\n');

  await page.route(`${HOST_ORIGIN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/widget.js') {
      return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(bundlePath) });
    }
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>e2e host</title></head>
<style>body { margin: 0; padding: 16px; font-family: sans-serif; }</style>
<body>${options.extraHtml ?? ''}${containers}<script src="/widget.js"></script>
<script>
  const config = ${JSON.stringify(config)};
  config.callbacks = config.callbacks || {};
  ${JSON.stringify(options.callbacks ?? [])}.forEach((name) => {
    config.callbacks[name] = (...args) => { window['${CALLBACK_BRIDGE}'](name, JSON.parse(JSON.stringify(args))); };
  });
  window.visenzewigmixwidget['wigmix_${packageName}']['${version}'].initWidget(config, ${JSON.stringify(live?.fieldMappings ?? fieldMappings)});
</script></body></html>`,
    });
  });
  await page.goto(`${HOST_ORIGIN}/`);
};
