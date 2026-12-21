import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';
import { bubble, chatWindow, openChat, sendInChat } from '../../helpers';
import { installVoiceFakes, SPOKEN_REPLY } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });

// Voice is off unless customizations.chatbot.voiceEnabled is true, and a session starts muted unless startMuted is false.
// Voice output is mocked at the voice proxy (POST /v1/voice/synthesize/<voiceId>), audio playback and the browser's
// SpeechRecognition are faked (see voice-helpers.ts).

const VOICE_ON = { customizations: { chatbot: { voiceEnabled: true, startMuted: false } } };
const UNMUTE = 'Unmute voice output';

const speakerButton = (page: Page, name: string): Locator => chatWindow(page).getByRole('button', { name, exact: true });

test.describe('ai-assistant / voice / voice output errors', () => {
  // A failing voice proxy is logged on purpose (HTTP status of the failed request, and the widget's own error).
  test.use({ allowedErrors: /Failed to load resource|mocked voice failure/ });

  test('TC-AA-141 when the voice proxy fails the chat shows "Voice narration is temporarily unavailable" and falls back to muted text replies', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page, { synthesisStatus: 502 });
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await sendInChat(page, 'shoes');

    await expect(chatWindow(page).getByRole('alert').filter({ hasText: 'Voice narration is temporarily unavailable' })).toBeVisible();
    await expect(speakerButton(page, UNMUTE)).toBeVisible();
    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    expect(voice.synthesis.length).toBeGreaterThan(0);
  });
});
