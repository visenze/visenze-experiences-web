import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / appearance', () => {

  test('TC-AA-20 basic entry: trigger button', { tag: '@visual' }, async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await expect(page.getByRole('button', { name: 'Style Assistant' })).toBeVisible();
    await expect(page.locator('.e2e-widget')).toHaveScreenshot('basic-trigger.png');
  });
});
