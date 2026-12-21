import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';
import { bubble, chatWindow, openChat, sendInChat } from '../../helpers';
import { installVoiceFakes, SPOKEN_REPLY } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });
const micInChat = (page: Page): Locator => chatWindow(page).getByRole('button', { name: /Hold the mic to record|Stop recording and send|Transcribing voice message/ });

/** Opens the full-screen chat from the launcher entry's Ask AI button. */
const openAskAi = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'AI Mode' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

/** Opens the launcher's mic entry screen. */
const openMicEntry = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Search by voice' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

/** Opens the embedded overview's full-screen chat. */
const openEmbeddedFullScreen = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'See Results' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

const embedded = { 'data-entry': 'embedded', 'data-query': 'red running shoes' };

test.describe('ai-assistant / voice / disabled by default', () => {
  test('TC-AA-100 basic: with voice off the drawer has no speaker or mic button and sends no voice request', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'shoes');

    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: /voice output/ })).toHaveCount(0);
    await expect(micInChat(page)).toHaveCount(0);
    expect(voice.synthesis).toHaveLength(0);
    expect(await voice.played()).toBe(0);
  });

  test('TC-AA-101 prompt-box: with voice off the drawer opened by a question has no voice controls', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'prompt-box', 'data-pid': 'pid-1' } });

    await page.getByRole('textbox', { name: 'Type your question' }).fill('Is it comfortable?');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: /voice output/ })).toHaveCount(0);
    await expect(micInChat(page)).toHaveCount(0);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-102 launcher: with voice off the full-screen chat has no speaker or mic button', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await openAskAi(page);
    await sendInChat(page, 'shoes');

    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: /voice output/ })).toHaveCount(0);
    await expect(micInChat(page)).toHaveCount(0);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-103 embedded: with voice off the full-screen chat has no speaker or mic button', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: embedded });

    await openEmbeddedFullScreen(page);

    await expect(chatWindow(page).getByRole('textbox', { name: 'Type your question' })).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: /voice output/ })).toHaveCount(0);
    await expect(micInChat(page)).toHaveCount(0);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-104 launcher: with voice off the mic entry screen offers typing instead, with "Voice input unavailable"', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await openMicEntry(page);

    await expect(chatWindow(page).getByText('Voice input unavailable')).toBeVisible();
    await expect(chatWindow(page).getByRole('textbox', { name: 'Type your question' })).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: 'Tap to record' })).toHaveCount(0);
  });
});
