import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';
import { bubble, chatWindow, openChat, sendInChat } from '../../helpers';
import { installVoiceFakes, SPOKEN_REPLY } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });

// Voice is off unless customizations.chatbot.voiceEnabled is true, and a session starts muted unless startMuted is false.
// Voice output is mocked at the voice proxy (POST /v1/voice/synthesize/<voiceId>), audio playback and the browser's
// SpeechRecognition are faked (see voice-helpers.ts).

const VOICE_ON = { customizations: { chatbot: { voiceEnabled: true, startMuted: false } } };
const MUTE = 'Mute voice output';
const UNMUTE = 'Unmute voice output';

const speakerButton = (page: Page, name: string): Locator => chatWindow(page).getByRole('button', { name, exact: true });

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

test.describe('ai-assistant / voice / startMuted and the speaker toggle', () => {
  test('TC-AA-110 startMuted defaults to muted: the toggle offers "Unmute voice output" and a reply is not spoken', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { chatbot: { voiceEnabled: true } } } });

    await openChat(page);
    await expect(speakerButton(page, UNMUTE)).toHaveAttribute('aria-pressed', 'true');
    await sendInChat(page, 'shoes');

    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    expect(voice.synthesis).toHaveLength(0);
    expect(await voice.played()).toBe(0);
  });

  test('TC-AA-111 startMuted false: the toggle offers "Mute voice output" and a reply is spoken through the voice proxy', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });

    await openChat(page);
    await expect(speakerButton(page, MUTE)).toHaveAttribute('aria-pressed', 'false');
    await sendInChat(page, 'shoes');

    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
    await expect.poll(() => voice.played()).toBeGreaterThan(0);
    expect(voice.synthesis.map((s) => s.body.text).join(' ')).toContain('Here is a great option for you.');
  });

  test('TC-AA-112 clicking the speaker toggle unmutes, and the next reply is spoken', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { chatbot: { voiceEnabled: true } } } });
    await openChat(page);

    await speakerButton(page, UNMUTE).click();

    await expect(speakerButton(page, MUTE)).toHaveAttribute('aria-pressed', 'false');
    await sendInChat(page, 'shoes');
    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
  });

  test('TC-AA-113 clicking the speaker toggle mutes, and the next reply is not spoken', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: VOICE_ON });
    await openChat(page);

    await speakerButton(page, MUTE).click();

    await expect(speakerButton(page, UNMUTE)).toHaveAttribute('aria-pressed', 'true');
    await sendInChat(page, 'shoes');
    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-114 launcher: the full-screen speaker toggle starts muted by default and unmutes on click', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: { customizations: { chatbot: { voiceEnabled: true } } } });
    await openAskAi(page);
    await expect(speakerButton(page, UNMUTE)).toBeVisible();

    await speakerButton(page, UNMUTE).click();
    await sendInChat(page, 'shoes');

    await expect(speakerButton(page, MUTE)).toBeVisible();
    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
  });

  test('TC-AA-115 launcher: startMuted false speaks the reply in the full-screen chat', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: VOICE_ON });

    await openAskAi(page);
    await sendInChat(page, 'shoes');

    await expect(speakerButton(page, MUTE)).toBeVisible();
    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
    await expect(bubble(page, SPOKEN_REPLY)).toBeVisible();
  });

  test('TC-AA-116 prompt-box: startMuted false speaks the reply in the drawer', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: { 'data-entry': 'prompt-box', 'data-pid': 'pid-1' }, config: VOICE_ON });

    await page.getByRole('textbox', { name: 'Type your question' }).fill('Is it comfortable?');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(speakerButton(page, MUTE)).toBeVisible();
    await expect.poll(() => voice.synthesis.length).toBeGreaterThan(0);
  });

  test('TC-AA-117 embedded: narration always starts muted, even with startMuted false, and can be unmuted', async ({ page, api, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    api.setChatReply({ text: SPOKEN_REPLY });
    await loadWidget({ attrs: embedded, config: VOICE_ON });
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();

    await openEmbeddedFullScreen(page);

    await expect(speakerButton(page, UNMUTE)).toHaveAttribute('aria-pressed', 'true');
    expect(voice.synthesis).toHaveLength(0);
    await speakerButton(page, UNMUTE).click();
    await expect(speakerButton(page, MUTE)).toBeVisible();
  });
});
