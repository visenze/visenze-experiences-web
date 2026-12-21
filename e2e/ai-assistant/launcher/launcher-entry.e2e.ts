import { expect, test } from '../../fixtures/test';
import { chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / launcher entry', () => {
  test('TC-AA-05 shows the search-by-image, voice and AI Mode buttons', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await expect(page.getByRole('button', { name: 'Search by image' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Search by voice' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'AI Mode' })).toBeVisible();
  });

  test('TC-AA-06 AI Mode opens the full-screen chat', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await page.getByRole('button', { name: 'AI Mode' }).click();

    await expect(chatWindow(page)).toBeVisible();
  });
});
