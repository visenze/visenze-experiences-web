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

test.describe('ai-assistant / voice / mic recording color', () => {
  const stopIconColor = (page: Page): Promise<string> => chatWindow(page).getByRole('button', { name: 'Stop recording and send' })
    .locator('div').first().evaluate((el) => getComputedStyle(el).color);

  test('TC-AA-142 the recording icon is red (#EF4444) by default', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await holdButton(page, micInChat(page));
    await expect(chatWindow(page).getByRole('button', { name: 'Stop recording and send' })).toBeVisible();

    expect(await stopIconColor(page)).toBe('rgb(239, 68, 68)');
    await releaseMouse(page);
  });

  test('TC-AA-143 inputBar.voiceRecordingColor sets the recording icon color', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { chatbot: { voiceEnabled: true, startMuted: false, inputBar: { voiceRecordingColor: '#0000ff' } } } } });
    await openChat(page);

    await holdButton(page, micInChat(page));
    await expect(chatWindow(page).getByRole('button', { name: 'Stop recording and send' })).toBeVisible();

    expect(await stopIconColor(page)).toBe('rgb(0, 0, 255)');
    await releaseMouse(page);
  });
});
