import type { Locator, Page } from '@playwright/test';
import path from 'node:path';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import {
  aiButton, askInChat, imageButton, isMobileViewport,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });

// The launcher entry (data-entry="launcher") and the embedded entry (data-entry="embedded"). Texts are the widget's English defaults
// (src/official-widgets/ai-assistant/default-config.ts, src/official-widgets/ai-search-launcher/default-config.ts).

const JACKET = path.join(__dirname, '../fixtures/assets/jacket.png');
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / breadcrumb trail', () => {
  const split = { customizations: { chatbot: { layout: 'splitlayout' } } };
  const trail = (page: Page): Locator => page.getByRole('navigation', { name: 'Search refinement steps' });

  test('TC-AA-337 each search becomes a pill: the latest is active, earlier ones can be selected', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Shoes. [[pid-1]]', products: [{ id: 'pid-1', title: 'Trail Runner' }] });
    await loadWidget({ attrs: LAUNCHER, config: split });
    await aiButton(page).click();
    await askInChat(page, 'running shoes', 'Shoes.');
    if (isMobileViewport(page)) {
      // Phones never show the products pane, so there is no trail.
      await expect(trail(page)).toHaveCount(0);
      return;
    }
    api.setChatReply({ text: 'Boots. [[pid-2]]', products: [{ id: 'pid-2', title: 'Hiking Boot' }] });
    await askInChat(page, 'winter boots', 'Boots.');

    await expect(trail(page).locator('[aria-current="true"]')).toHaveText('winter boots');
    await expect(chatWindow(page).getByText('Hiking Boot')).toBeVisible();
    await trail(page).getByRole('button', { name: 'Show results for: running shoes' }).click();

    await expect(trail(page).locator('[aria-current="true"]')).toHaveText('running shoes');
    await expect(chatWindow(page).getByText('Trail Runner')).toBeVisible();
    await expect(chatWindow(page).getByText('Hiking Boot')).toHaveCount(0);
  });

  test('TC-AA-338 more than four searches hide the middle ones behind a "show more" menu', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: split });
    await aiButton(page).click();
    for (const n of [1, 2, 3, 4, 5]) {
      api.setChatReply({ text: `Answer ${n}. [[pid-${n}]]`, products: [{ id: `pid-${n}`, title: `Item ${n}` }] });
      await askInChat(page, `search ${n}`, `Answer ${n}.`);
    }

    if (isMobileViewport(page)) {
      // Phones never show the products pane, so there is no trail.
      await expect(trail(page)).toHaveCount(0);
      return;
    }

    await expect(trail(page).getByRole('button', { name: 'Show results for: search 1' })).toBeVisible();
    await expect(trail(page).getByRole('button', { name: 'Show results for: search 3' })).toHaveCount(0);
    await trail(page).getByRole('button', { name: 'Show 1 more searches' }).click();
    await expect(page.getByRole('menu', { name: 'Hidden searches' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'search 3' }).click();

    // The selected search lives in the hidden range, so no visible pill is current; the latest one turns selectable and its products give way.
    await expect(chatWindow(page).getByText('Item 3')).toBeVisible();
    await expect(chatWindow(page).getByText('Item 5')).toHaveCount(0);
    await expect(trail(page).getByRole('button', { name: 'Show results for: search 5' })).toBeVisible();
  });

  test('TC-AA-339 breadcrumbTrail.active colours the current pill', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Shoes. [[pid-1]]', products: [{ id: 'pid-1', title: 'Trail Runner' }] });
    await loadWidget({
      attrs: LAUNCHER,
      config: { customizations: { ...split.customizations, breadcrumbTrail: { active: { backgroundColor: '#ff0000', fontColor: '#00ff00' } } } },
    });
    await aiButton(page).click();
    await askInChat(page, 'running shoes', 'Shoes.');
    if (isMobileViewport(page)) {
      // Phones never show the products pane, so there is no trail.
      await expect(trail(page)).toHaveCount(0);
      return;
    }

    const pill = trail(page).locator('[aria-current="true"]').locator('xpath=..');
    await expect(pill).toHaveCSS('background-color', 'rgb(255, 0, 0)');
    await expect(pill).toHaveCSS('color', 'rgb(0, 255, 0)');
  });

  test('TC-AA-340 breadcrumbTrail.inactive colours the earlier pills', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Shoes. [[pid-1]]', products: [{ id: 'pid-1', title: 'Trail Runner' }] });
    await loadWidget({
      attrs: LAUNCHER,
      config: { customizations: { ...split.customizations, breadcrumbTrail: { inactive: { backgroundColor: '#0000ff', fontColor: '#ffff00' } } } },
    });
    await aiButton(page).click();
    await askInChat(page, 'running shoes', 'Shoes.');
    await askInChat(page, 'more shoes', 'Shoes.');
    if (isMobileViewport(page)) {
      // Phones never show the products pane, so there is no trail.
      await expect(trail(page)).toHaveCount(0);
      return;
    }

    const pill = trail(page).getByRole('button', { name: 'Show results for: running shoes' });
    await expect(pill).toHaveCSS('background-color', 'rgb(0, 0, 255)');
    await expect(pill).toHaveCSS('color', 'rgb(255, 255, 0)');
  });

  test('TC-AA-341 a search by image only is labelled "Image search" in the trail', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Similar jackets. [[pid-1]]', products: [{ id: 'pid-1', title: 'Trail Runner' }] });
    await loadWidget({ attrs: LAUNCHER, config: split });
    await imageButton(page).click();

    await page.locator('input[type="file"]').setInputFiles(JACKET);

    await expect(bubble(page, 'Similar jackets.')).toBeVisible();
    if (isMobileViewport(page)) {
      // Phones never show the products pane, so there is no trail.
      await expect(trail(page)).toHaveCount(0);
      return;
    }
    await expect(trail(page).locator('[aria-current="true"]')).toHaveText('Image search');
  });
});
