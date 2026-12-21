import type { Locator, Page } from '@playwright/test';
import { lastChatParams } from '../../../fixtures/api-mocks';
import { expect, test } from '../../../fixtures/test';
import { bubble, chatWindow, openChat } from '../../helpers';
import { holdButton, installVoiceFakes, releaseMouse } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });

// Voice is off unless customizations.chatbot.voiceEnabled is true, and a session starts muted unless startMuted is false.
// Voice output is mocked at the voice proxy (POST /v1/voice/synthesize/<voiceId>), audio playback and the browser's
// SpeechRecognition are faked (see voice-helpers.ts).

const VOICE_ON = { customizations: { chatbot: { voiceEnabled: true, startMuted: false } } };
const micInChat = (page: Page): Locator => chatWindow(page).getByRole('button', { name: /Hold the mic to record|Stop recording and send|Transcribing voice message/ });

/** Opens the full-screen chat from the launcher entry's Ask AI button. */
const openAskAi = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'AI Mode' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

test.describe('ai-assistant / voice / in-chat microphone', () => {
  test('TC-AA-133 holding the mic records, shows the live transcript, and releasing sends it as a message', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: 'Try the trail runner.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await holdButton(page, micInChat(page));
    await expect(chatWindow(page).getByRole('button', { name: 'Stop recording and send' })).toHaveAttribute('aria-pressed', 'true');
    expect(await voice.recordings()).toBe(1);
    await voice.say('red running sho', false);
    await expect(chatWindow(page).getByRole('textbox', { name: 'Type your question' })).toHaveValue('red running sho');
    await voice.say('red running shoes');
    await releaseMouse(page);

    await expect(bubble(page, 'Try the trail runner.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('red running shoes');
  });

  test('TC-AA-134 while the transcript is being finalised the mic shows "Transcribing voice message" and is disabled', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: 'Try the trail runner.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await holdButton(page, micInChat(page));
    await voice.say('hiking boots');
    await releaseMouse(page);

    const transcribing = chatWindow(page).getByRole('button', { name: 'Transcribing voice message' });
    await expect(transcribing).toBeDisabled();
    await expect(bubble(page, 'Try the trail runner.')).toBeVisible();
    await expect(micInChat(page)).toHaveAttribute('title', 'Hold the mic to record');
  });

  test('TC-AA-135 the recording state tells screen readers "Listening" until words arrive', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await holdButton(page, micInChat(page));

    await expect(chatWindow(page).getByRole('status').filter({ hasText: 'Listening' })).toHaveCount(1);
    await voice.say('boots', false);
    await expect(chatWindow(page).getByRole('status').filter({ hasText: 'boots' })).toHaveCount(1);
    await releaseMouse(page);
  });

  test('TC-AA-136 the mic describes how to use it for screen readers (press and hold, release to send)', async ({ page, loadWidget }) => {
    await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await expect(micInChat(page)).toHaveAccessibleDescription('Press and hold, or press and hold Space or Enter, to record. Release to send.');
  });

  test('TC-AA-137 holding Space on the focused mic records and releasing it sends the message', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: 'Try the trail runner.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await micInChat(page).focus();
    await page.keyboard.down('Space');
    await expect(chatWindow(page).getByRole('button', { name: 'Stop recording and send' })).toBeVisible();
    await voice.say('sandals');
    await page.keyboard.up('Space');

    await expect(bubble(page, 'Try the trail runner.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('sandals');
  });

  test('TC-AA-138 launcher: the full-screen chat mic records and sends like the drawer', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: 'Try the trail runner.' });
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: VOICE_ON });
    await openAskAi(page);

    await holdButton(page, micInChat(page));
    await voice.say('winter coats');
    await releaseMouse(page);

    await expect(bubble(page, 'Try the trail runner.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('winter coats');
  });
});
