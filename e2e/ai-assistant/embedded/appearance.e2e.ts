import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / appearance', () => {


  test('TC-AA-25 embedded AI overview', { tag: '@visual' }, async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Red running shoes work well for tempo runs and races. Look for a light, responsive foam.' });
    await loadWidget({ attrs: { 'data-entry': 'embedded', 'data-query': 'red running shoes' } });

    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();
    await expect(page.locator('.e2e-widget')).toHaveScreenshot('embedded-overview.png');
  });
});
