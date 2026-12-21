import { backendResponse } from '../../fixtures/live';
import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / real backend', () => {

  test('TC-AA-52 the embedded entry shows a real AI overview', { tag: '@live' }, async ({ page, loadWidget, live }) => {
    test.skip(!live.testData.query, 'Add testData.query for ai-assistant in e2e/credentials.json.');
    const response = backendResponse(page, /chat\/shopping-assistant/);
    await loadWidget({ attrs: { 'data-entry': 'embedded', 'data-query': live.testData.query! } });

    expect((await response).ok(), 'the real backend answered').toBe(true);
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible({ timeout: 60_000 });
  });
});
