import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';
import { chatWindow, openChat } from '../../helpers';
import { installVoiceFakes } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });

// Voice is off unless customizations.chatbot.voiceEnabled is true, and a session starts muted unless startMuted is false.
// Voice output is mocked at the voice proxy (POST /v1/voice/synthesize/<voiceId>), audio playback and the browser's
// SpeechRecognition are faked (see voice-helpers.ts).

const VOICE_ON = { customizations: { chatbot: { voiceEnabled: true, startMuted: false } } };
const MUTE = 'Mute voice output';
const UNMUTE = 'Unmute voice output';

const speakerButton = (page: Page, name: string): Locator => chatWindow(page).getByRole('button', { name, exact: true });
const micInChat = (page: Page): Locator => chatWindow(page).getByRole('button', { name: /Hold the mic to record|Stop recording and send|Transcribing voice message/ });

/** Opens the full-screen chat from the launcher entry's Ask AI button. */
const openAskAi = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'AI Mode' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

/** Opens the embedded overview's full-screen chat. */
const openEmbeddedFullScreen = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'See Results' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

const embedded = { 'data-entry': 'embedded', 'data-query': 'red running shoes' };

test.describe('ai-assistant / voice / voiceEnabled', () => {
  test('TC-AA-105 basic: voiceEnabled shows the speaker toggle and the hold-to-record mic button in the drawer', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });

    await openChat(page);

    await expect(speakerButton(page, MUTE)).toBeVisible();
    await expect(micInChat(page)).toBeVisible();
    await expect(micInChat(page)).toHaveAttribute('title', 'Hold the mic to record');
  });

  test('TC-AA-106 prompt-box: voiceEnabled shows the voice controls in the drawer a question opens', async ({ page, api, loadWidget }) => {
    await installVoiceFakes(page);
    api.setChatReply({ text: 'Plain answer.' });
    await loadWidget({ attrs: { 'data-entry': 'prompt-box', 'data-pid': 'pid-1' }, config: { customizations: { chatbot: { voiceEnabled: true, startMuted: true } } } });

    await page.getByRole('textbox', { name: 'Type your question' }).fill('Is it comfortable?');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(speakerButton(page, UNMUTE)).toBeVisible();
    await expect(micInChat(page)).toBeVisible();
  });

  test('TC-AA-107 launcher: voiceEnabled shows the speaker toggle and mic button in the full-screen chat', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: VOICE_ON });

    await openAskAi(page);

    await expect(speakerButton(page, MUTE)).toBeVisible();
    await expect(micInChat(page)).toBeVisible();
  });

  test('TC-AA-108 embedded: voiceEnabled shows the speaker toggle and mic button in the full-screen chat', async ({ page, api, loadWidget }) => {
    await installVoiceFakes(page);
    api.setChatReply({ text: 'Plain answer.' });
    await loadWidget({ attrs: embedded, config: VOICE_ON });

    await openEmbeddedFullScreen(page);

    await expect(speakerButton(page, UNMUTE)).toBeVisible();
    await expect(micInChat(page)).toBeVisible();
  });

  test('TC-AA-109 a browser without speech recognition still gets the speaker toggle but no mic button', async ({ page, loadWidget }) => {
    await installVoiceFakes(page, { recognitionSupported: false });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });

    await openChat(page);

    await expect(speakerButton(page, MUTE)).toBeVisible();
    await expect(micInChat(page)).toHaveCount(0);
  });
});
