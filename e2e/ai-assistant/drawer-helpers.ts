import type { Locator, Page } from '@playwright/test';
import { expect } from '../fixtures/test';
import { chatWindow } from './helpers';

/** The basic entry's trigger button. `name` is its accessible name (the triggerCTA text). */
export const trigger = (page: Page, name = 'Style Assistant'): Locator => page.getByRole('button', { name });

/** The visible text inside the trigger button (empty for an icon-only layout). */
export const triggerText = (page: Page): Locator => page.locator('.wigmix-popup-trigger-text');

/** The chat header title (<h2>) of the open drawer. */
export const chatHeading = (page: Page): Locator => chatWindow(page).getByRole('heading', { level: 2 });

/** True on the tablet and mobile projects, where the drawer fills the screen. */
export const isSmallScreen = (page: Page): boolean => (page.viewportSize()?.width ?? 1280) < 1024;

/** Opens the chat from the basic entry's trigger button. */
export const openFrom = async (page: Page, name = 'Style Assistant'): Promise<void> => {
  await trigger(page, name).click();
  await expect(chatWindow(page)).toBeVisible();
};

/**
 * Makes the widget client (what `initWidget` returns) reachable as `window.__e2eClient`. The shared host page
 * (fixtures/load-widget.ts) does not keep it, so this wraps `initWidget` as the bundle registers itself.
 * Call before `loadWidget`.
 */
export const exposeClient = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const wrapEntry = (entry: Record<string, unknown>): void => {
      const original = entry['initWidget'] as (...a: unknown[]) => unknown;
      entry['initWidget'] = (...args: unknown[]): unknown => {
        const client = original(...args);
        w['__e2eClient'] = client;
        return client;
      };
    };
    const child = (obj: Record<string, unknown>): Record<string, unknown> => new Proxy(obj, {
      set(target, key, value): boolean {
        if (value && typeof (value as Record<string, unknown>)['initWidget'] === 'function') {
          wrapEntry(value as Record<string, unknown>);
        }
        target[key as string] = value;
        return true;
      },
    });
    const root = new Proxy({} as Record<string, unknown>, {
      set(target, key, value): boolean {
        target[key as string] = child(value as Record<string, unknown>);
        return true;
      },
    });
    Object.defineProperty(window, 'visenzewigmixwidget', { configurable: true, get: () => root, set: () => undefined });
  });
};

/** Calls a method of the widget client, e.g. `callClient(page, 'openWithMessage', ['Hi'])`. */
export const callClient = async (page: Page, method: string, args: unknown[] = []): Promise<void> => {
  await page.evaluate(({ m, a }) => {
    const client = (window as unknown as Record<string, Record<string, (...x: unknown[]) => unknown>>)['__e2eClient'];
    client?.[m]?.(...a);
  }, { m: method, a: args });
};

/** A tiny inline SVG logo as a data URL (no network call), `size` px square, filled with `fill`. */
export const logoUrl = (fill = '#ff0000', size = 40): string => `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="${fill}"/></svg>`,
)}`;
