import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { chatWindow } from '../helpers';
import {
  aiButton, askInChat, closeFullScreen, launcherConfig, PRODUCTS,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const DEFAULT_AI_GREETING = 'Hi! How can I help you find what you\'re looking for today?';
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / AI Mode full-screen chat', () => {
  test('TC-AA-311 AI Mode opens a full-screen chat that starts with the default greeting', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER });

    await aiButton(page).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(closeFullScreen(page)).toBeVisible();
    // The greeting is local: opening the chat does not call the backend.
    expect(api.requestsTo(/\/chat\/shopping-assistant/)).toHaveLength(0);
    await expect(chatWindow(page).getByText(DEFAULT_AI_GREETING).first()).toBeVisible();
  });

  test('TC-AA-312 greetings.ai replaces the opening message of the AI Mode chat', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ greetings: { ai: 'Welcome! Ask me anything about our shoes.' } }) });

    await aiButton(page).click();

    await expect(chatWindow(page).getByText('Welcome! Ask me anything about our shoes.').first()).toBeVisible();
    await expect(chatWindow(page).getByText(DEFAULT_AI_GREETING)).toHaveCount(0);
  });

  test('TC-AA-313 the AI Mode greeting is not repeated when the conversation is resumed', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'A reply about shoes.' });
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ greetings: { ai: 'Greeting shown once.' } }) });
    await aiButton(page).click();
    await askInChat(page, 'shoes', 'A reply about shoes.');

    await closeFullScreen(page).click();
    await expect(chatWindow(page)).toBeHidden();
    await aiButton(page).click();

    await expect(chatWindow(page).getByText('A reply about shoes.').first()).toBeVisible();
    await expect(chatWindow(page).getByText('Greeting shown once.')).toHaveCount(1);
  });

  test('TC-AA-314 sends a message from the full-screen chat and shows the reply and products', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'These two fit. [[pid-1]] [[pid-2]]', products: PRODUCTS });
    await loadWidget({ attrs: LAUNCHER });
    await aiButton(page).click();

    await askInChat(page, 'shoes for hiking', 'These two fit.');

    expect(lastChatParams(api)?.get('q')).toBe('shoes for hiking');
    await expect(chatWindow(page).getByText('Trail Runner')).toBeVisible();
    await expect(chatWindow(page).getByText('Hiking Boot')).toBeVisible();
  });

  test('TC-AA-315 the close button hides the chat and returns focus to the AI Mode button', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER });
    await aiButton(page).click();
    await expect(chatWindow(page)).toBeVisible();

    await closeFullScreen(page).click();

    await expect(chatWindow(page)).toBeHidden();
    await expect(aiButton(page)).toBeFocused();
  });

  test('TC-AA-316 Start new chat clears the conversation and shows the greeting again', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'A reply that will be cleared.' });
    await loadWidget({ attrs: LAUNCHER });
    await aiButton(page).click();
    await askInChat(page, 'hello', 'A reply that will be cleared.');

    await page.getByRole('button', { name: 'Start new chat' }).click();

    await expect(chatWindow(page).getByText('A reply that will be cleared.')).toHaveCount(0);
    await expect(chatWindow(page).getByText(DEFAULT_AI_GREETING).first()).toBeVisible();
  });
});
