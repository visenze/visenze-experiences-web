import { expect, test } from '../../../fixtures/test';
import {
  cssOf, ENTRY_ATTRS, startChat,
} from '../../chat-helpers';
import { bubble, chatWindow } from '../../helpers';

test.use({ widget: 'ai-assistant' });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / title and bot icon', () => {
  test('TC-AA-181 chatbot.title is the chat header in the drawer and in the full-screen chat', async ({ page, loadWidget }) => {
    await loadWidget({
      elements: [ENTRY_ATTRS.basic, ENTRY_ATTRS.launcher],
      config: customizations({ chatbot: { title: 'Fitzy Helper' } }),
    });

    await page.getByRole('button', { name: 'Style Assistant' }).click();
    await expect(chatWindow(page).getByRole('heading', { name: 'Fitzy Helper' })).toBeVisible();
    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
    await expect(chatWindow(page)).toBeHidden();
    await page.getByRole('button', { name: 'AI Mode' }).click();

    await expect(chatWindow(page).getByRole('heading', { name: 'Fitzy Helper' })).toBeVisible();
    await expect(chatWindow(page)).toHaveAccessibleName('Fitzy Helper');
  });

  test('TC-AA-182 chatbot.botIcon replaces the sparkle avatar beside each answer', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Branded answer.' });
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ chatbot: { botIcon: { url: 'https://images.e2e.invalid/bot-logo.svg' } } }),
    });

    const chat = await startChat(page, 'basic');

    await expect(bubble(page, 'Branded answer.')).toBeVisible();
    const logo = chat.locator('[style*="bot-logo.svg"]');
    await expect(logo.first()).toBeVisible();
    expect(await cssOf(logo, 'background-image')).toContain('bot-logo.svg');
  });
});
