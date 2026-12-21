import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../fixtures/test';
import { callClient, chatHeading, exposeClient, openFrom } from '../drawer-helpers';
import { chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };
const css = (locator: Locator, prop: string): Promise<string> => locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
const rootVar = (page: Page, name: string): Promise<string> => page.evaluate((n) => document.documentElement.style.getPropertyValue(n), name);
/** The drawer's own panel (its first child): it carries the chat's background colour. */
const panel = (page: Page): Locator => chatWindow(page).locator('> div').first();

test.describe('ai-assistant / drawer / look and feel', () => {
  test('TC-AA-237 generalLayout.backgroundColor and fontColor colour the drawer and publish --wigmix-* variables', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { generalLayout: { backgroundColor: '#ffeecc', fontColor: '#112233' } } } });

    await openFrom(page);

    expect(await css(panel(page), 'background-color')).toBe('rgb(255, 238, 204)');
    expect(await css(chatHeading(page), 'color')).toBe('rgb(17, 34, 51)');
    expect(await rootVar(page, '--wigmix-background-primary')).toBe('#ffeecc');
    expect(await rootVar(page, '--wigmix-text-primary')).toBe('#112233');
  });

  test('TC-AA-238 generalLayout.fontFamily is applied to the drawer', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { generalLayout: { fontFamily: 'Georgia, serif' } } } });

    await openFrom(page);

    expect(await css(chatWindow(page), 'font-family')).toContain('Georgia');
  });

  test('TC-AA-239 generalLayout.darkModeDefault starts the drawer in dark mode', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: BASIC,
      config: { customizations: { generalLayout: { darkModeDefault: true, backgroundColorDark: '#101820', fontColorDark: '#eeeeee' } } },
    });

    await openFrom(page);

    expect(await css(panel(page), 'background-color')).toBe('rgb(16, 24, 32)');
    expect(await css(chatHeading(page), 'color')).toBe('rgb(238, 238, 238)');
    expect(await rootVar(page, '--wigmix-background-primary')).toBe('#101820');
  });

  test('TC-AA-240 the page can switch dark mode on and off with the widget client', async ({ page, loadWidget }) => {
    await exposeClient(page);
    await loadWidget({ attrs: BASIC, config: { customizations: { generalLayout: { backgroundColorDark: '#101820', backgroundColor: '#ffffff' } } } });
    await openFrom(page);
    expect(await css(panel(page), 'background-color')).toBe('rgb(255, 255, 255)');

    await callClient(page, 'toggleDarkMode');
    await expect.poll(() => css(panel(page), 'background-color')).toBe('rgb(16, 24, 32)');

    await callClient(page, 'toggleDarkMode');
    await expect.poll(() => css(panel(page), 'background-color')).toBe('rgb(255, 255, 255)');
  });
});
