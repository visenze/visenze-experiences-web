import type { Page } from '@playwright/test';
import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import { installVoiceFakes } from '../voice-helpers';

test.use({ widget: 'ai-assistant' });

// Voice is off unless customizations.chatbot.voiceEnabled is true, and a session starts muted unless startMuted is false.
// Voice output is mocked at the voice proxy (POST /v1/voice/synthesize/<voiceId>), audio playback and the browser's
// SpeechRecognition are faked (see voice-helpers.ts).

const VOICE_ON = { customizations: { chatbot: { voiceEnabled: true, startMuted: false } } };

/** Opens the launcher's mic entry screen. */
const openMicEntry = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Search by voice' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

test.describe('ai-assistant / voice / launcher mic entry', () => {
  test('TC-AA-144 the mic search button is shown by default, even with voiceEnabled off', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await expect(page.getByRole('button', { name: 'Search by voice' })).toBeVisible();
  });

  test('TC-AA-145 micEntryEnabled false hides the mic search button but keeps the others', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: { customizations: { aiAssistant: { launcher: { micEntryEnabled: false } } } } });

    await expect(page.getByRole('button', { name: 'AI Mode' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Search by voice' })).toHaveCount(0);
  });

  test('TC-AA-146 the mic search opens a full-screen mic screen with "Tap to record", without a chat input', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: VOICE_ON });

    await openMicEntry(page);

    await expect(chatWindow(page).getByRole('button', { name: 'Tap to record' })).toBeVisible();
    await expect(chatWindow(page).getByText('Tap to record').last()).toBeVisible();
    await expect(chatWindow(page).getByRole('textbox')).toHaveCount(0);
  });

  test('TC-AA-147 tapping the mic records, shows what is heard, and tapping again sends it as a message', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: 'Try the trail runner.' });
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: VOICE_ON });
    await openMicEntry(page);

    await chatWindow(page).getByRole('button', { name: 'Tap to record' }).click();
    const stop = chatWindow(page).getByRole('button', { name: 'Stop recording and send' });
    await expect(stop).toHaveAttribute('aria-pressed', 'true');
    await expect(chatWindow(page).getByRole('status').filter({ hasText: 'Listening' })).toHaveCount(1);
    await voice.say('red dress', false);
    await expect(chatWindow(page).getByRole('status').filter({ hasText: 'red dress' })).toHaveCount(1);
    await voice.say('red dress');
    await stop.click();

    await expect(bubble(page, 'Try the trail runner.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('red dress');
  });

  test('TC-AA-148 the recording stops by itself after 5 seconds by default', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: VOICE_ON });
    await openMicEntry(page);

    await chatWindow(page).getByRole('button', { name: 'Tap to record' }).click();
    const stop = chatWindow(page).getByRole('button', { name: 'Stop recording and send' });
    await expect(stop).toBeVisible();
    await page.waitForTimeout(2500);
    await expect(stop).toBeVisible();

    await expect(stop).toHaveCount(0, { timeout: 6000 });
    await expect(chatWindow(page).getByRole('button', { name: 'Tap to record' })).toBeVisible();
  });

  test('TC-AA-149 aiAssistant.launcher.voiceRecordingMaxDurationSeconds changes when the recording stops by itself', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({
      attrs: { 'data-entry': 'launcher' },
      config: { customizations: { chatbot: { voiceEnabled: true, startMuted: false }, aiAssistant: { launcher: { voiceRecordingMaxDurationSeconds: 1 } } } },
    });
    await openMicEntry(page);

    const start = Date.now();
    await chatWindow(page).getByRole('button', { name: 'Tap to record' }).click();
    const stop = chatWindow(page).getByRole('button', { name: 'Stop recording and send' });
    await expect(stop).toBeVisible();

    await expect(stop).toHaveCount(0, { timeout: 3500 });
    expect(Date.now() - start).toBeLessThan(3500);
  });
});
