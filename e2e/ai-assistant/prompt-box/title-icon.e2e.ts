import { expect, test } from '../../fixtures/test';
import { LOGO_URL, logos, panel, promptBoxConfig } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };

test.describe('ai-assistant / prompt box / title icon', () => {
  test('TC-AA-256 shows the logo and the title text side by side when a logo and a title are set', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy', titleIcon: { url: LOGO_URL } }) });

    await expect(logos(page, 'Ask Fitzy')).toHaveCount(1);
    await expect(logos(page, 'Ask Fitzy')).toHaveAttribute('src', LOGO_URL);
    await expect(page.getByRole('heading', { name: 'Ask Fitzy' })).toBeVisible();
    // the logo replaces the sparkle
    await expect(panel(page, 'Ask Fitzy').locator('svg')).toHaveCount(1); // only the send arrow remains
    const logo = (await logos(page, 'Ask Fitzy').boundingBox())!;
    const text = (await page.getByRole('heading', { name: 'Ask Fitzy' }).boundingBox())!;
    expect(logo.x).toBeLessThan(text.x);
  });

  test('TC-AA-257 shows only the logo when a logo is set without a title, and keeps the title for screen readers', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ titleIcon: { url: LOGO_URL } }) });

    await expect(logos(page)).toHaveCount(1);
    const heading = page.getByRole('heading', { name: 'Ask AI about this product' });
    await expect(heading).toHaveCount(1);
    const box = (await heading.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(1);
    expect(box.height).toBeLessThanOrEqual(1);
  });

  test('TC-AA-258 layout ICON shows only the logo', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy', titleIcon: { url: LOGO_URL, layout: 'ICON' } }) });

    await expect(logos(page, 'Ask Fitzy')).toHaveCount(1);
    expect((await page.getByRole('heading', { name: 'Ask Fitzy' }).boundingBox())!.width).toBeLessThanOrEqual(1);
  });

  test('TC-AA-259 layout TEXT shows only the title, without a logo or sparkle', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy', titleIcon: { url: LOGO_URL, layout: 'TEXT' } }) });

    await expect(page.getByRole('heading', { name: 'Ask Fitzy' })).toBeVisible();
    await expect(logos(page, 'Ask Fitzy')).toHaveCount(0);
    // only the send arrow svg remains
    await expect(panel(page, 'Ask Fitzy').locator('svg')).toHaveCount(1);
  });

  test('TC-AA-260 layout TEXT_ICON puts the logo after the title', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy', titleIcon: { url: LOGO_URL, layout: 'TEXT_ICON' } }) });

    const logo = (await logos(page, 'Ask Fitzy').boundingBox())!;
    const text = (await page.getByRole('heading', { name: 'Ask Fitzy' }).boundingBox())!;
    expect(logo.x).toBeGreaterThan(text.x);
  });

  test('TC-AA-261 sizes the logo with height and width', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy', titleIcon: { url: LOGO_URL, height: 40, width: 60 } }) });

    await expect(logos(page, 'Ask Fitzy')).toHaveCSS('height', '40px');
    await expect(logos(page, 'Ask Fitzy')).toHaveCSS('width', '60px');
  });

  test('TC-AA-262 gives the logo a default height of 24 pixels when no height is set', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy', titleIcon: { url: LOGO_URL } }) });

    await expect(logos(page, 'Ask Fitzy')).toHaveCSS('height', '24px');
  });

  test('TC-AA-263 tints the logo with the configured colour', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy', titleIcon: { url: LOGO_URL, color: '#ff0000' } }) });

    // a tinted logo is drawn as a coloured mask over an invisible copy of the image
    const mask = panel(page, 'Ask Fitzy').locator('span.wigmix-entry-logo > span');
    await expect(mask).toHaveCount(1);
    await expect(mask).toHaveCSS('background-color', 'rgb(255, 0, 0)');
  });
});
