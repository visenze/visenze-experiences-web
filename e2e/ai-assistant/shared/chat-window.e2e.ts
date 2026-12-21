import { expect, test } from '../../fixtures/test';
import { bubble, bubbles, chatWindow, openChat, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / chat window', () => {
  test('TC-AA-40 closing the chat hides it and returns focus to the trigger button', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();

    await expect(chatWindow(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Style Assistant' })).toBeFocused();
  });

  test('TC-AA-41 "Start new chat" clears the conversation', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Try a lightweight trail shoe.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'shoes for hiking');
    await expect(bubble(page, 'Try a lightweight trail shoe.')).toBeVisible();
    await chatWindow(page).getByRole('button', { name: 'Start new chat' }).click();

    await expect(bubbles(page, 'Try a lightweight trail shoe.')).toHaveCount(0);
    await expect(bubbles(page, 'shoes for hiking')).toHaveCount(0);
  });

  test('TC-AA-42 clicking a recommended product calls onProductClick with its link', async ({ page, api, loadWidget, callbacks }) => {
    api.setChatReply({ text: 'A good pick. [[pid-1]]', products: [{ id: 'pid-1', title: 'Trail Runner' }] });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, callbacks: ['onProductClick'] });

    await openChat(page);
    await sendInChat(page, 'shoes');
    await chatWindow(page).getByText('Trail Runner').click();

    await expect.poll(() => callbacks.filter((c) => c.name === 'onProductClick')).toHaveLength(1);
    expect(String(callbacks.find((c) => c.name === 'onProductClick')?.args[2])).toContain('/product/pid-1');
  });

  test('TC-AA-43 does not restore the conversation after a reload when persistChatEnabled is off', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'This should not come back.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { chatbot: { persistChatEnabled: false } } } });

    await openChat(page);
    await sendInChat(page, 'first question');
    await expect(bubble(page, 'This should not come back.')).toBeVisible();
    await page.reload();
    await openChat(page);

    await expect(bubbles(page, 'This should not come back.')).toHaveCount(0);
    expect(api.requestsTo(/\/chat\/history/)).toHaveLength(0);
  });
});
