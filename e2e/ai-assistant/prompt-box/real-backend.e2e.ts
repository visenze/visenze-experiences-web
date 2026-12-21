import { backendResponse } from '../../fixtures/live';
import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / real backend', () => {

  test('TC-AA-51 the prompt box answers a question about a real product', { tag: '@live' }, async ({ page, loadWidget, live }) => {
    test.skip(!live.testData.pid, 'Add testData.pid for ai-assistant in e2e/credentials.json.');
    await loadWidget({ attrs: { 'data-entry': 'prompt-box', 'data-pid': live.testData.pid! } });

    const response = backendResponse(page, /chat\/shopping-assistant/);
    await page.getByRole('textbox', { name: 'Type your question' }).fill('What is this product made of?');
    await page.getByRole('button', { name: 'Send message' }).click();

    const answered = await response;
    expect(answered.ok(), 'the real backend answered').toBe(true);
    expect(new URL(answered.url()).searchParams.get('pid')).toBe(live.testData.pid);
    await expect(page.getByRole('status').first()).not.toBeEmpty({ timeout: 60_000 });
  });
});
