import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / appearance', () => {


  test('TC-AA-23 launcher entry', { tag: '@visual' }, async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await expect(page.getByRole('button', { name: 'AI Mode' })).toBeVisible();
    await expect(page.locator('.e2e-widget')).toHaveScreenshot('launcher.png');
  });
});
