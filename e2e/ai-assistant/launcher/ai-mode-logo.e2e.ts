import { expect, test } from '../../fixtures/test';
import {
  aiButton, launcherConfig,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const LOGO = 'https://cdn.visenze.com/e2e/brand-logo.png';
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / AI Mode logo (askAiEntryIcon)', () => {

  test('TC-AA-305 shows only a 32px logo in a 38px-high button (no text) when a url is set and the layout is left at its default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ askAiEntryIcon: { url: LOGO } }) });

    await expect(aiButton(page).locator('img')).toHaveAttribute('src', LOGO);
    await expect(aiButton(page)).toHaveText('');
    // The accessible name stays "AI Mode" whatever the layout.
    await expect(aiButton(page)).toHaveAccessibleName('AI Mode');
    // A logo-only button keeps the camera button's 38px height, with a 32px-tall logo.
    const logo = await aiButton(page).locator('img').boundingBox();
    const button = await aiButton(page).boundingBox();
    expect(Math.round(logo?.height ?? 0)).toBe(32);
    expect(Math.round(button?.height ?? 0)).toBe(38);
  });


  test('TC-AA-306 layout TEXT shows only the text although a logo url is set', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ askAiEntryIcon: { url: LOGO, layout: 'TEXT' } }) });

    await expect(aiButton(page)).toHaveText('AI Mode');
    await expect(aiButton(page).locator('img')).toHaveCount(0);
  });

  test('TC-AA-307 layout ICON_TEXT puts the logo before the text, 22px tall by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ askAiEntryIcon: { url: LOGO, layout: 'ICON_TEXT' } }) });

    await expect(aiButton(page)).toHaveText('AI Mode');
    await expect(aiButton(page).locator('img')).toBeVisible();
    expect(await aiButton(page).evaluate((el) => el.firstElementChild?.tagName)).toBe('IMG');
    expect(await aiButton(page).evaluate((el) => el.firstChild?.nodeType)).toBe(1); // an element, not the text, comes first
    expect(Math.round((await aiButton(page).locator('img').boundingBox())?.height ?? 0)).toBe(22);
  });

  test('TC-AA-308 layout TEXT_ICON puts the text before the logo', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ askAiEntryIcon: { url: LOGO, layout: 'TEXT_ICON' } }) });

    await expect(aiButton(page)).toHaveText('AI Mode');
    await expect(aiButton(page).locator('img')).toBeVisible();
    expect(await aiButton(page).evaluate((el) => el.firstChild?.nodeType)).toBe(3); // the text node comes first
    expect(await aiButton(page).evaluate((el) => el.lastElementChild?.tagName)).toBe('IMG');
  });

  test('TC-AA-309 height and width size the logo in pixels', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ askAiEntryIcon: { url: LOGO, layout: 'ICON', height: 20, width: 60 } }) });

    await expect(aiButton(page).locator('img')).toBeVisible();
    const logo = await aiButton(page).locator('img').boundingBox();
    expect(Math.round(logo?.height ?? 0)).toBe(20);
    expect(Math.round(logo?.width ?? 0)).toBe(60);
  });

  test('TC-AA-310 padding x and y set the space between the button border and a logo', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ askAiEntryIcon: { url: LOGO, layout: 'ICON', padding: { x: 10, y: 6 } } }) });

    await expect(aiButton(page)).toHaveCSS('padding-left', '10px');
    await expect(aiButton(page)).toHaveCSS('padding-right', '10px');
    await expect(aiButton(page)).toHaveCSS('padding-top', '6px');
    await expect(aiButton(page)).toHaveCSS('padding-bottom', '6px');
  });
});
