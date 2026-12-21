import type { Locator, Page } from '@playwright/test';
import { expect } from '../fixtures/test';

// Small helpers so ai-assistant test bodies read like the manual steps they automate.

/** The open chat (side drawer or full screen). */
export const chatWindow = (page: Page): Locator => page.getByRole('dialog');

/** Every chat bubble containing this text. Excludes the screen-reader-only copy the chat keeps of each reply. */
export const bubbles = (page: Page, text: string): Locator => page.locator('div:not(.sr-only)').filter({ hasText: text, hasNot: page.locator('div') });

/** The first chat bubble containing this text (one match, so it can be asserted on directly). Use `bubbles` to count them. */
export const bubble = (page: Page, text: string): Locator => bubbles(page, text).first();

/** Clicks the basic entry's "Style Assistant" button and waits for the chat. */
export const openChat = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Style Assistant' }).click();
  await expect(chatWindow(page)).toBeVisible();
};

/** Types a message in the open chat and sends it. */
export const sendInChat = async (page: Page, message: string): Promise<void> => {
  await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill(message);
  await chatWindow(page).getByRole('button', { name: 'Send message' }).click();
};
