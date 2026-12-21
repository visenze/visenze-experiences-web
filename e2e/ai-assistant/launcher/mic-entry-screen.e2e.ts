import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import {
  launcherConfig, micButton,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const DEFAULT_MIC_GREETING = 'Tell me what you\'re looking for and I\'ll find it for you.';
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / mic entry screen', () => {
  test('TC-AA-329 Search by voice opens the mic screen with the default greeting and a text fallback when voice is off', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER });

    await micButton(page).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(chatWindow(page).getByText(DEFAULT_MIC_GREETING)).toBeVisible();
    // chatbot.voiceEnabled is off by default, so the screen offers typing instead of recording.
    await expect(chatWindow(page).getByText('Voice input unavailable')).toBeVisible();
    await expect(chatWindow(page).getByRole('textbox', { name: 'Type your question' })).toBeVisible();
  });

  test('TC-AA-330 greetings.mic replaces the greeting on the mic screen', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ greetings: { mic: 'Say what you are after.' } }) });

    await micButton(page).click();

    await expect(chatWindow(page).getByText('Say what you are after.')).toBeVisible();
    await expect(chatWindow(page).getByText(DEFAULT_MIC_GREETING)).toHaveCount(0);
  });

  test('TC-AA-331 the mic screen text fallback sends a typed message and then shows the chat', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Typed instead of spoken.' });
    await loadWidget({ attrs: LAUNCHER });
    await micButton(page).click();

    await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill('red dress');
    await chatWindow(page).getByRole('button', { name: 'Send message' }).click();

    await expect(bubble(page, 'Typed instead of spoken.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('red dress');
  });
});
