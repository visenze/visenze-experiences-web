import type { Locator, Page } from '@playwright/test';
import { expect } from '../fixtures/test';
import { chatWindow } from './helpers';

// Helpers for the launcher and embedded entries (kept apart from helpers.ts, which is shared).

/** Config that sets `customizations.aiAssistant.launcher`, plus any other customizations. */
export const launcherConfig = (
  launcher: Record<string, unknown> = {},
  customizations: Record<string, unknown> = {},
): Record<string, unknown> => ({
  customizations: { ...customizations, aiAssistant: { launcher } },
});

/** The three entry-bar buttons of the launcher. */
export const imageButton = (page: Page): Locator => page.getByRole('button', { name: 'Search by image' });
export const micButton = (page: Page): Locator => page.getByRole('button', { name: 'Search by voice' });
export const aiButton = (page: Page): Locator => page.getByRole('button', { name: 'AI Mode' });

/** The close button of the full-screen chat. */
export const closeFullScreen = (page: Page): Locator => page.getByRole('button', { name: 'Close full screen' });

/** True when the viewport is at or below the widget's mobile breakpoint (767px): there the split layout never engages. */
export const isMobileViewport = (page: Page): boolean => (page.viewportSize()?.width ?? 1280) <= 767;

/**
 * Holds every chat reply back until `release()` is called, so a test can look at the loading state.
 * Registered after the api fixture's route, so it runs first and hands the request on with `fallback()`.
 */
export const holdChatReplies = async (page: Page): Promise<() => void> => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/chat\/shopping-assistant/, async (route) => {
    await gate;
    await route.fallback();
  });
  return release;
};

/** Sends a message in the open full-screen chat and waits until the reply text is on screen. */
export const askInChat = async (page: Page, message: string, expectedReply: string): Promise<void> => {
  await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill(message);
  await chatWindow(page).getByRole('button', { name: 'Send message' }).click();
  await expect(chatWindow(page).getByText(expectedReply).first()).toBeVisible();
};

export const PRODUCTS = [
  { id: 'pid-1', title: 'Trail Runner' },
  { id: 'pid-2', title: 'Hiking Boot' },
];
