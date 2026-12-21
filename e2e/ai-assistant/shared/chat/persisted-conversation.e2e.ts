import { expect, test } from '../../../fixtures/test';
import {
  ageStoredChat, ENTRY_ATTRS,
} from '../../chat-helpers';
import { bubble, bubbles, chatWindow, openChat, sendInChat } from '../../helpers';

test.use({ widget: 'ai-assistant' });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / persisted conversation', () => {
  test('TC-AA-192 persistChatTtlMinutes: a conversation older than the TTL is not restored', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'This will expire.' });
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { persistChatTtlMinutes: 1 } }) });

    await openChat(page);
    await sendInChat(page, 'first question');
    await expect(bubble(page, 'This will expire.')).toBeVisible();
    expect(await ageStoredChat(page, 5)).toBeGreaterThan(0);
    await page.reload();
    await openChat(page);

    await expect(chatWindow(page).getByRole('textbox', { name: 'Type your question' })).toBeVisible();
    await expect(bubbles(page, 'first question')).toHaveCount(0);
    await expect(bubbles(page, 'This will expire.')).toHaveCount(0);
    expect(api.requestsTo(/\/chat\/history/)).toHaveLength(0);
  });

  test('TC-AA-193 persistChatTtlMinutes: a longer TTL keeps an hour-old conversation resumable', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Still here after an hour.' });
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { persistChatTtlMinutes: 120 } }) });

    await openChat(page);
    await sendInChat(page, 'first question');
    await expect(bubble(page, 'Still here after an hour.')).toBeVisible();
    // The default TTL is 30 minutes, so this only comes back because the TTL was raised to 120.
    expect(await ageStoredChat(page, 60)).toBeGreaterThan(0);
    await page.reload();
    await openChat(page);

    await expect(bubble(page, 'first question')).toBeVisible();
    await expect(bubble(page, 'Still here after an hour.')).toBeVisible();
    expect(api.requestsTo(/\/chat\/history/).length).toBeGreaterThan(0);
  });
});
