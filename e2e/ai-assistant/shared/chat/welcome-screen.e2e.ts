import { lastChatParams } from '../../../fixtures/api-mocks';
import { expect, test } from '../../../fixtures/test';
import {
  ENTRY_ATTRS,
} from '../../chat-helpers';
import { bubble, bubbles, chatWindow, openChat } from '../../helpers';

test.use({ widget: 'ai-assistant' });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / welcome screen', () => {
  const WELCOME = {
    enabled: true,
    title: 'Hi, I am Fitzy',
    intro: 'I can help you find the perfect fit.',
    suggestionsLabel: 'Not sure where to start?',
    suggestions: ['Show me running shoes', 'Gift ideas', 'What is new?'],
  };

  test('TC-AA-177 by default the launcher chat greets with the built-in message and shows no welcome block', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: ENTRY_ATTRS.launcher });

    await page.getByRole('button', { name: 'AI Mode' }).click();

    const chat = chatWindow(page);
    await expect(chat.getByRole('log').getByText('How can I help you find what you\'re looking for today?')).toBeVisible();
    await expect(chat.getByRole('log').getByRole('heading')).toHaveCount(0);
  });

  test('TC-AA-178 welcomeScreen shows its title, intro, label and suggestion chips in the drawer', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { welcomeScreen: WELCOME } }) });

    await openChat(page);

    const log = chatWindow(page).getByRole('log');
    await expect(log.getByRole('heading', { name: 'Hi, I am Fitzy' })).toBeVisible();
    await expect(log.getByText('I can help you find the perfect fit.')).toBeVisible();
    await expect(log.getByText('Not sure where to start?')).toBeVisible();
    await expect(log.getByRole('button')).toHaveText(['Show me running shoes', 'Gift ideas', 'What is new?']);
  });

  test('TC-AA-179 clicking a welcome suggestion sends it as the message and the welcome block goes away', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Gifts are my speciality.' });
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { welcomeScreen: WELCOME } }) });

    await openChat(page);
    await chatWindow(page).getByRole('button', { name: 'Gift ideas' }).click();

    await expect(bubble(page, 'Gifts are my speciality.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('Gift ideas');
    await expect(chatWindow(page).getByRole('heading', { name: 'Hi, I am Fitzy' })).toHaveCount(0);
    await expect(bubbles(page, 'Gift ideas')).not.toHaveCount(0);
  });

  test('TC-AA-180 welcomeScreen replaces the launcher chat\'s built-in greeting', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: ENTRY_ATTRS.launcher, config: customizations({ chatbot: { welcomeScreen: WELCOME } }) });

    await page.getByRole('button', { name: 'AI Mode' }).click();

    const chat = chatWindow(page);
    await expect(chat.getByRole('heading', { name: 'Hi, I am Fitzy' })).toBeVisible();
    await expect(chat.getByRole('button', { name: 'Show me running shoes' })).toBeVisible();
    await expect(chat.getByRole('log').getByText('How can I help you find what you\'re looking for today?')).toHaveCount(0);
  });
});
