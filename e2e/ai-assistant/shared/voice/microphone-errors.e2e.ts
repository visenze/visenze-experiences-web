import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';
import { chatWindow, openChat } from '../../helpers';
import { holdButton, installVoiceFakes, releaseMouse } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });

// Voice is off unless customizations.chatbot.voiceEnabled is true, and a session starts muted unless startMuted is false.
// Voice output is mocked at the voice proxy (POST /v1/voice/synthesize/<voiceId>), audio playback and the browser's
// SpeechRecognition are faked (see voice-helpers.ts).

const VOICE_ON = { customizations: { chatbot: { voiceEnabled: true, startMuted: false } } };
const micInChat = (page: Page): Locator => chatWindow(page).getByRole('button', { name: /Hold the mic to record|Stop recording and send|Transcribing voice message/ });

/** Opens the launcher's mic entry screen. */
const openMicEntry = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Search by voice' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

test.describe('ai-assistant / voice / microphone errors', () => {
  // The widget logs the recognizer's error code with console.error on purpose.
  test.use({ allowedErrors: /not-allowed/ });

  test('TC-AA-139 a microphone error shows "Voice input unavailable" and the mic can be tried again', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await holdButton(page, micInChat(page));
    await voice.failRecognition('not-allowed');
    await releaseMouse(page);

    await expect(chatWindow(page).getByRole('alert').filter({ hasText: 'Voice input unavailable' })).toHaveCount(1);
    await expect(micInChat(page)).toHaveAttribute('title', 'Voice input unavailable');
    await holdButton(page, micInChat(page));
    await expect(chatWindow(page).getByRole('button', { name: 'Stop recording and send' })).toBeVisible();
    await releaseMouse(page);
  });

  test('TC-AA-140 a microphone error on the mic screen shows "Voice input unavailable" and allows another try', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: VOICE_ON });
    await openMicEntry(page);

    await chatWindow(page).getByRole('button', { name: 'Tap to record' }).click();
    await voice.failRecognition('not-allowed');

    await expect(chatWindow(page).getByRole('alert')).toHaveText('Voice input unavailable');
    await expect(chatWindow(page).getByRole('button', { name: 'Tap to record' })).toBeEnabled();
  });
});
