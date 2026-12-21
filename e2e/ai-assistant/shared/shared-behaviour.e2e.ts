import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / shared behaviour', () => {
  test('TC-AA-08 renders every entry on one page without errors', async ({ page, loadWidget }) => {
    await loadWidget({
      elements: [{ 'data-entry': 'basic' }, { 'data-entry': 'prompt-box', 'data-pid': 'pid-1' }, { 'data-entry': 'launcher' }],
    });

    await expect(page.getByRole('button', { name: 'Style Assistant' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ask AI about this product' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'AI Mode' })).toBeVisible();
    // Page errors and console errors are checked automatically for every test.
  });
});
