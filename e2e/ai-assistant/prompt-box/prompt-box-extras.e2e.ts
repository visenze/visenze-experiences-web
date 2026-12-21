import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / prompt-box extras', () => {
  test('TC-AA-44 the Find Similar button asks the assistant for similar products', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Here are similar products.' });
    await loadWidget({
      attrs: { 'data-entry': 'prompt-box', 'data-pid': 'pid-42' },
      config: { customizations: { aiAssistant: { promptBox: { findSimilar: { enabled: true } } } } },
    });

    await page.getByRole('button', { name: 'Find Similar' }).click();

    await expect(bubble(page, 'Here are similar products.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('find similar products');
    expect(lastChatParams(api)?.get('pid')).toBe('pid-42');
  });

  test('TC-AA-45 a suggested question is sent when clicked', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'No, it is not waterproof.' });
    await loadWidget({
      attrs: { 'data-entry': 'prompt-box', 'data-pid': 'pid-42' },
      config: { customizations: { aiAssistant: { promptBox: { suggestedQuestions: ['Is it waterproof?', 'Does it run small?'] } } } },
    });

    await page.getByRole('button', { name: 'Is it waterproof?' }).click();

    await expect(bubble(page, 'No, it is not waterproof.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('Is it waterproof?');
  });
});
