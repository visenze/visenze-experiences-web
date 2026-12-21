import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/test';
import { bubble, chatWindow } from '../../helpers';
import { installVoiceFakes } from '../../voice-helpers';

test.use({ widget: 'ai-assistant' });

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

test.describe('ai-assistant / voice / greetings', () => {
  const greetingConfig = (chatbot: Record<string, unknown>, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    customizations: {
      chatbot: { voiceEnabled: true, startMuted: false, ...chatbot },
      aiAssistant: { launcher: { greetings: { ai: 'Hello, I can help you shop.', mic: 'Say what you are looking for.' }, ...extra } },
    },
  });

  test('TC-AA-124 voiceGreetingEnabled: the Ask AI greeting is shown as a bubble and spoken', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: greetingConfig({ voiceGreetingEnabled: true }) });

    await openAskAi(page);

    await expect(bubble(page, 'Hello, I can help you shop.')).toBeVisible();
    await expect.poll(() => voice.synthesis.map((s) => s.body.text)).toContain('Hello, I can help you shop.');
    await expect.poll(() => voice.played()).toBeGreaterThan(0);
  });

  test('TC-AA-125 by default (voiceGreetingEnabled unset) the greeting is shown but not spoken', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: greetingConfig({}) });

    await openAskAi(page);

    await expect(bubble(page, 'Hello, I can help you shop.')).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-126 voiceGreetingEnabled with startMuted: the greeting is shown but not spoken', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: greetingConfig({ voiceGreetingEnabled: true, startMuted: true }) });

    await openAskAi(page);

    await expect(bubble(page, 'Hello, I can help you shop.')).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-127 voiceGreetingEnabled without voiceEnabled: nothing is spoken', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: greetingConfig({ voiceEnabled: false, voiceGreetingEnabled: true }) });

    await openAskAi(page);

    await expect(bubble(page, 'Hello, I can help you shop.')).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-128 the mic entry greeting is shown on the mic screen and spoken when voiceGreetingEnabled', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: greetingConfig({ voiceGreetingEnabled: true }) });

    await openMicEntry(page);

    await expect(chatWindow(page).getByText('Say what you are looking for.')).toBeVisible();
    await expect.poll(() => voice.synthesis.map((s) => s.body.text)).toContain('Say what you are looking for.');
  });

  test('TC-AA-129 the mic entry greeting is shown but not spoken when voiceGreetingEnabled is off', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: greetingConfig({}) });

    await openMicEntry(page);

    await expect(chatWindow(page).getByText('Say what you are looking for.')).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-130 welcomeScreen.spokenGreeting is spoken when the chat opens but never shown as text', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({
      attrs: { 'data-entry': 'launcher' },
      config: greetingConfig({ voiceGreetingEnabled: true, welcomeScreen: { enabled: true, title: 'Welcome!', intro: 'Ask me anything.', spokenGreeting: 'Welcome to the store, how can I help?' } }),
    });

    await openAskAi(page);

    await expect(chatWindow(page).getByText('Welcome!')).toBeVisible();
    await expect.poll(() => voice.synthesis.map((s) => s.body.text)).toContain('Welcome to the store, how can I help?');
    await expect(chatWindow(page).getByText('Welcome to the store, how can I help?')).toHaveCount(0);
    // The welcome replaces the canned Ask AI greeting.
    expect(voice.synthesis.map((s) => s.body.text)).not.toContain('Hello, I can help you shop.');
  });

  test('TC-AA-131 spokenGreetingEnabled false silences welcomeScreen.spokenGreeting', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({
      attrs: { 'data-entry': 'launcher' },
      config: greetingConfig({
        voiceGreetingEnabled: true,
        welcomeScreen: { enabled: true, title: 'Welcome!', spokenGreeting: 'Welcome to the store, how can I help?', spokenGreetingEnabled: false },
      }),
    });

    await openAskAi(page);

    await expect(chatWindow(page).getByText('Welcome!')).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });

  test('TC-AA-132 spokenGreeting is not spoken without voiceGreetingEnabled', async ({ page, loadWidget }) => {
    const voice = await installVoiceFakes(page);
    await loadWidget({
      attrs: { 'data-entry': 'launcher' },
      config: greetingConfig({ welcomeScreen: { enabled: true, title: 'Welcome!', spokenGreeting: 'Welcome to the store, how can I help?' } }),
    });

    await openAskAi(page);

    await expect(chatWindow(page).getByText('Welcome!')).toBeVisible();
    await page.waitForTimeout(500);
    expect(voice.synthesis).toHaveLength(0);
  });
});
