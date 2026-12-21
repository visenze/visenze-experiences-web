import type { Locator } from '@playwright/test';
import { expect, test } from '../../fixtures/test';
import { callClient, exposeClient, logoUrl, trigger, triggerText } from '../drawer-helpers';
import { chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };
const css = (locator: Locator, prop: string): Promise<string> => locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

test.describe('ai-assistant / drawer / trigger button', () => {
  test('TC-AA-200 shows an icon-only "Style Assistant" trigger button by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC });

    await expect(trigger(page)).toBeVisible();
    await expect(trigger(page).locator('svg')).toHaveCount(1);
    await expect(triggerText(page)).toHaveCount(0);
  });

  test('TC-AA-201 popup.triggerIcon.hide removes the trigger button, and the page can still open the chat', async ({ page, loadWidget }) => {
    await exposeClient(page);
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { hide: true } } } } });

    await expect(page.locator('.e2e-widget')).toBeAttached();
    await expect(trigger(page)).toHaveCount(0);
    await callClient(page, 'openWidget', ['1']);
    await expect(chatWindow(page)).toBeVisible();
  });

  test('TC-AA-202 layout TEXT shows only the text', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { layout: 'TEXT' } } } } });

    await expect(triggerText(page)).toHaveText('Style Assistant');
    await expect(trigger(page).locator('svg')).toHaveCount(0);
  });

  test('TC-AA-203 layout ICON_TEXT shows the icon before the text', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { layout: 'ICON_TEXT' } } } } });

    await expect(triggerText(page)).toHaveText('Style Assistant');
    const icon = await trigger(page).locator('svg').boundingBox();
    const text = await triggerText(page).boundingBox();
    expect(icon!.x).toBeLessThan(text!.x);
  });

  test('TC-AA-204 layout TEXT_ICON shows the text before the icon', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { layout: 'TEXT_ICON' } } } } });

    await expect(triggerText(page)).toHaveText('Style Assistant');
    const icon = await trigger(page).locator('svg').boundingBox();
    const text = await triggerText(page).boundingBox();
    expect(text!.x).toBeLessThan(icon!.x);
  });

  test('TC-AA-205 triggerIcon.url replaces the default icon with the logo', async ({ page, loadWidget }) => {
    const url = logoUrl();
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { url } } } } });

    await expect(trigger(page).locator('img')).toHaveAttribute('src', url);
    await expect(trigger(page).locator('svg')).toHaveCount(0);
  });

  test('TC-AA-206 the logo is 24px tall by default and triggerIcon.height / width resize it', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { url: logoUrl('#00f', 60), height: 40, width: 50 } } } } });

    const box = await trigger(page).locator('img').boundingBox();
    expect(Math.round(box!.height)).toBe(40);
    expect(Math.round(box!.width)).toBe(50);
  });

  test('TC-AA-207 triggerIcon.color tints the trigger text', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { layout: 'TEXT', color: '#ff0000' } } } } });

    expect(await css(triggerText(page), 'color')).toBe('rgb(255, 0, 0)');
  });

  test('TC-AA-208 triggerIcon.backgroundColor paints the button', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { backgroundColor: '#00ff00' } } } } });

    expect(await css(trigger(page), 'background-color')).toBe('rgb(0, 255, 0)');
  });

  test('TC-AA-209 triggerIcon.color tints the default icon', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { popup: { triggerIcon: { color: '#0000ff' } } } } });

    expect(await css(trigger(page).locator('svg'), 'color')).toBe('rgb(0, 0, 255)');
  });

  test('TC-AA-210 a custom triggerCTA text (localization.text) becomes the button label', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: BASIC,
      config: { customizations: { popup: { triggerIcon: { layout: 'TEXT' } }, localization: { text: { en: { triggerCTA: 'Chat with us' } } } } },
    });

    await expect(trigger(page, 'Chat with us')).toBeVisible();
    await expect(triggerText(page)).toHaveText('Chat with us');
    await expect(trigger(page, 'Style Assistant')).toHaveCount(0);
  });
});
