import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / prompt-box entry', () => {
  test('TC-AA-04 asks about the product given in data-pid', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'It runs true to size.' });
    await loadWidget({ attrs: { 'data-entry': 'prompt-box', 'data-pid': 'pid-42' } });

    await expect(page.getByRole('heading', { name: 'Ask AI about this product' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Type your question' }).fill('Does it run small?');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(bubble(page, 'It runs true to size.').first()).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('Does it run small?');
    expect(lastChatParams(api)?.get('pid')).toBe('pid-42');
  });
});
