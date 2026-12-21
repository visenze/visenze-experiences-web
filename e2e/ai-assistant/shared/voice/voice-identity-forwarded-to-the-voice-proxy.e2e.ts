import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';
import { bubble, chatWindow, openChat, sendInChat } from '../../helpers';
import { installVoiceFakes, SPOKEN_REPLY } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });

// Voice is off unless customizations.chatbot.voiceEnabled is true, and a session starts muted unless startMuted is false.
// Voice output is mocked at the voice proxy (POST /v1/voice/synthesize/<voiceId>), audio playback and the browser's
// SpeechRecognition are faked (see voice-helpers.ts).

const VOICE_ON = { customizations: { chatbot: { voiceEnabled: true, startMuted: false } } };

/** Opens the full-screen chat from the launcher entry's Ask AI button. */
const openAskAi = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'AI Mode' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

test.describe('ai-assistant / voice / voice identity forwarded to the voice proxy', () => {
  test('TC-AA-118 by default the proxy gets the built-in voice, model and settings, plus app key and placement', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });

    await openChat(page);
    await sendInChat(page, 'shoes');

    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
    const [request] = voice.synthesis;
    expect(request?.voiceId).toBe('21m00Tcm4TlvDq8ikWAM');
    expect(request?.body.model_id).toBe('eleven_multilingual_v2');
    expect(request?.body.voice_settings).toEqual({ stability: 0.5, similarity_boost: 0.75 });
    expect(request?.url.searchParams.get('app_key')).toBe('e2e-app-key');
    expect(request?.url.searchParams.get('placement_id')).toBe('1');
    expect(request?.url.searchParams.get('output_format')).toBe('mp3_44100_128');
  });

  test('TC-AA-119 voiceId is used as the voice in the proxy path', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { chatbot: { voiceEnabled: true, startMuted: false, voiceId: 'custom-voice-42' } } } });

    await openChat(page);
    await sendInChat(page, 'shoes');

    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
    expect(voice.synthesis.every((s) => s.voiceId === 'custom-voice-42')).toBe(true);
  });

  test('TC-AA-120 voiceModelId is sent as model_id', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { chatbot: { voiceEnabled: true, startMuted: false, voiceModelId: 'eleven_turbo_v2_5' } } } });

    await openChat(page);
    await sendInChat(page, 'shoes');

    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
    expect(voice.synthesis[0]?.body.model_id).toBe('eleven_turbo_v2_5');
  });

  test('TC-AA-121 voiceSettings stability and similarityBoost are sent as voice_settings', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({
      attrs: { 'data-entry': 'basic' },
      config: { customizations: { chatbot: { voiceEnabled: true, startMuted: false, voiceSettings: { stability: 0.2, similarityBoost: 0.9 } } } },
    });

    await openChat(page);
    await sendInChat(page, 'shoes');

    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
    expect(voice.synthesis[0]?.body.voice_settings).toEqual({ stability: 0.2, similarity_boost: 0.9 });
  });

  test('TC-AA-122 launcher: voiceId, voiceModelId and voiceSettings reach the proxy from the full-screen chat too', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({
      attrs: { 'data-entry': 'launcher' },
      config: { customizations: { chatbot: { voiceEnabled: true, startMuted: false, voiceId: 'v-launcher', voiceModelId: 'm-launcher', voiceSettings: { stability: 0.1, similarityBoost: 0.3 } } } },
    });

    await openAskAi(page);
    await sendInChat(page, 'shoes');

    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
    expect(voice.synthesis[0]?.voiceId).toBe('v-launcher');
    expect(voice.synthesis[0]?.body).toMatchObject({ model_id: 'm-launcher', voice_settings: { stability: 0.1, similarity_boost: 0.3 } });
  });

  test('TC-AA-123 with voice off, voiceId and voiceSettings are ignored and nothing is sent to the proxy', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({
      attrs: { 'data-entry': 'basic' },
      config: { customizations: { chatbot: { voiceEnabled: false, startMuted: false, voiceId: 'custom-voice-42' } } },
    });

    await openChat(page);
    await sendInChat(page, 'shoes');

    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });
});
