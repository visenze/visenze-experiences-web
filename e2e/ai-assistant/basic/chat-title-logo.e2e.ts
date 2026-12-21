import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../fixtures/test';
import { chatHeading, logoUrl, openFrom } from '../drawer-helpers';
import { chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };

test.describe('ai-assistant / drawer / chat title logo', () => {
  const logo = (page: Page): Locator => chatHeading(page).locator('img');
  const label = (page: Page): Locator => chatHeading(page).locator('span').filter({ hasText: 'Shopping Assistant' });
  const withLogo = (icon: Record<string, unknown>): Record<string, unknown> => ({ customizations: { aiAssistant: { chatTitleIcon: { url: logoUrl(), ...icon } } } });

  test('TC-AA-227 chatTitleIcon.url alone shows the logo followed by the title text', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: withLogo({}) });

    await openFrom(page);

    await expect(logo(page)).toHaveAttribute('src', logoUrl());
    await expect(label(page)).toBeVisible();
    await expect.poll(async () => (await logo(page).boundingBox())!.x < (await label(page).boundingBox())!.x).toBe(true);
  });

  test('TC-AA-228 layout ICON_TEXT shows the logo before the text', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: withLogo({ layout: 'ICON_TEXT' }) });

    await openFrom(page);

    // Retried: the drawer is still sliding in, so two measurements taken a moment apart can disagree.
    await expect.poll(async () => (await logo(page).boundingBox())!.x < (await label(page).boundingBox())!.x).toBe(true);
    await expect(label(page)).toBeVisible();
  });

  test('TC-AA-229 layout TEXT_ICON shows the text before the logo', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: withLogo({ layout: 'TEXT_ICON' }) });

    await openFrom(page);

    await expect.poll(async () => (await label(page).boundingBox())!.x < (await logo(page).boundingBox())!.x).toBe(true);
  });

  test('TC-AA-230 layout ICON shows only the logo, while the title stays available to screen readers', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: withLogo({ layout: 'ICON' }) });

    await openFrom(page);

    await expect(logo(page)).toBeVisible();
    await expect(label(page)).toHaveClass(/sr-only/);
    await expect(chatWindow(page)).toHaveAccessibleName('Shopping Assistant');
  });

  test('TC-AA-231 layout TEXT shows only the title text, without the logo', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: withLogo({ layout: 'TEXT' }) });

    await openFrom(page);

    await expect(logo(page)).toHaveCount(0);
    await expect(label(page)).toBeVisible();
  });

  test('TC-AA-232 chatTitleIcon height and width size the logo', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: withLogo({ height: 36, width: 70 }) });

    await openFrom(page);

    const box = await logo(page).boundingBox();
    expect(Math.round(box!.height)).toBe(36);
    expect(Math.round(box!.width)).toBe(70);
  });

  test('TC-AA-233 the logo is 24px tall by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: withLogo({}) });

    await openFrom(page);

    await expect.poll(async () => Math.round((await logo(page).boundingBox())?.height ?? 0)).toBe(24);
  });

  test('TC-AA-234 without a url only the title text is shown, whatever the layout', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { aiAssistant: { chatTitleIcon: { layout: 'ICON' } } } } });

    await openFrom(page);

    await expect(chatHeading(page).locator('img')).toHaveCount(0);
    await expect(chatHeading(page)).toHaveText('Shopping Assistant');
  });
});
