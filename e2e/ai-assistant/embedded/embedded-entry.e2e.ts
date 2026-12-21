import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / embedded entry', () => {
  test('TC-AA-07 shows an AI overview of data-query', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Red running shoes are great for tempo runs.' });
    await loadWidget({ attrs: { 'data-entry': 'embedded', 'data-query': 'red running shoes' } });

    await expect(bubble(page, 'Red running shoes are great for tempo runs.').first()).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('red running shoes');
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();
  });
});
