import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / appearance', () => {


  test('TC-AA-22 prompt-box entry', { tag: '@visual' }, async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'prompt-box', 'data-pid': 'pid-1' } });

    await expect(page.getByRole('heading', { name: 'Ask AI about this product' })).toBeVisible();
    await expect(page.locator('.e2e-widget')).toHaveScreenshot('prompt-box.png');
  });
});
