import path from 'node:path';
import { lastChatParams } from '../../../fixtures/api-mocks';
import { expect, test } from '../../../fixtures/test';
import {
  cssOf, ENTRY_ATTRS, startChat,
} from '../../chat-helpers';
import { bubble, bubbles, sendInChat } from '../../helpers';

test.use({ widget: 'ai-assistant' });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / conversation controls', () => {
  test('TC-AA-196 suggested replies show two chips and "Show more..." reveals the rest', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'What do you like? ((Sneakers)) ((Boots)) ((Sandals)) ((Loafers))' });
    await loadWidget({ attrs: ENTRY_ATTRS.basic });

    const chat = await startChat(page, 'basic');

    const chips = chat.getByRole('group', { name: 'Suggested replies' });
    await expect(chips.getByRole('button', { name: 'Sneakers' })).toBeVisible();
    await expect(chips.getByRole('button', { name: 'Boots' })).toBeVisible();
    await expect(chips.getByRole('button', { name: 'Sandals' })).toHaveCount(0);
    await chips.getByRole('button', { name: 'Show more...' }).click();

    await expect(chips.getByRole('button', { name: 'Sandals' })).toBeVisible();
    await expect(chips.getByRole('button', { name: 'Loafers' })).toBeVisible();
    await expect(chips.getByRole('button', { name: 'Show more...' })).toHaveCount(0);
  });

  test('TC-AA-197 "Start new chat" in the full-screen chat clears the conversation and starts a new one', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Try a lightweight trail shoe.' });
    await loadWidget({ attrs: ENTRY_ATTRS.launcher });

    const chat = await startChat(page, 'launcher', 'shoes for hiking');
    await expect(bubble(page, 'Try a lightweight trail shoe.')).toBeVisible();
    const firstChatId = lastChatParams(api)?.get('chat_id');
    await chat.getByRole('button', { name: 'Start new chat' }).click();

    await expect(bubbles(page, 'Try a lightweight trail shoe.')).toHaveCount(0);
    await expect(bubbles(page, 'shoes for hiking')).toHaveCount(0);
    await expect(chat.getByRole('log').getByText('How can I help you find what you\'re looking for today?')).toBeVisible();
    await sendInChat(page, 'sandals');
    await expect.poll(() => lastChatParams(api)?.get('q')).toBe('sandals');
    // The new conversation does not continue the old chat id (when the first request had one).
    if (firstChatId) {
      expect(lastChatParams(api)?.get('chat_id')).not.toBe(firstChatId);
    }
  });

  test('TC-AA-198 chatbot.inputBar border and menuPanel style the input bar and its add-image menu', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: ENTRY_ATTRS.launcher,
      config: customizations({
        chatbot: {
          inputBar: {
            border: { width: 4, color: '#ff0000', colorDark: '#ff0000' },
            menuPanel: { backgroundColor: '#00ff00', backgroundColorDark: '#00ff00', fontColor: '#000000', fontColorDark: '#000000', border: { width: 2, color: '#0000ff', colorDark: '#0000ff' } },
          },
        },
      }),
    });

    const chat = await startChat(page, 'launcher');

    const inputBar = chat.locator('[style*="border-top"]');
    await expect(inputBar).toHaveCount(1);
    expect(await cssOf(inputBar, 'border-top-width')).toBe('4px');
    expect(await cssOf(inputBar, 'border-top-color')).toBe('rgb(255, 0, 0)');
    await chat.getByRole('button', { name: 'Add image' }).click();
    const menu = chat.getByRole('button', { name: 'Open camera' }).locator('xpath=..');
    await expect(menu).toBeVisible();
    expect(await cssOf(menu, 'background-color')).toBe('rgb(0, 255, 0)');
    expect(await cssOf(menu, 'border-top-width')).toBe('2px');
    expect(await cssOf(menu, 'border-top-color')).toBe('rgb(0, 0, 255)');
  });

  test('TC-AA-199 a picture uploaded in the full-screen chat shows as the shopper\'s message and is sent', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Nice jacket. Here are similar ones.' });
    await loadWidget({ attrs: ENTRY_ATTRS.launcher });

    const chat = await startChat(page, 'launcher', 'hello');
    await expect(bubble(page, 'Nice jacket. Here are similar ones.')).toBeVisible();
    await chat.getByRole('button', { name: 'Add image' }).click();
    await chat.locator('input[type="file"]').setInputFiles(path.join(__dirname, '../fixtures/assets/jacket.png'));

    await expect(chat.getByRole('img', { name: 'Uploaded image' })).toBeVisible();
    await expect.poll(() => api.requestsTo(/\/chat\/shopping-assistant/).length).toBe(2);
    const imageRequest = api.requestsTo(/\/chat\/shopping-assistant/)[1];
    expect(imageRequest?.postDataBuffer()?.toString('latin1')).toContain('name="image"');
  });
});
