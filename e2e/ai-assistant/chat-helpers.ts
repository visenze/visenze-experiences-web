import type { Locator, Page } from '@playwright/test';
import type { ApiMock, MockProduct } from '../fixtures/api-mocks';
import { expect } from '../fixtures/test';
import { chatWindow, openChat, sendInChat } from './helpers';

// Helpers for the chat-area tests (ai-assistant.chat.e2e.ts).

export type Entry = 'basic' | 'prompt-box' | 'launcher' | 'embedded';

/** Container attributes for each entry point. */
export const ENTRY_ATTRS: Record<Entry, Record<string, string>> = {
  basic: { 'data-entry': 'basic' },
  'prompt-box': { 'data-entry': 'prompt-box', 'data-pid': 'pid-42' },
  launcher: { 'data-entry': 'launcher' },
  embedded: { 'data-entry': 'embedded', 'data-query': 'red shoes' },
};

/** Widest viewport that still counts as "mobile" for the widget (customizations.breakpoints.mobile.maxWidth). */
export const MOBILE_MAX_WIDTH = 767;

/** True when the page is wider than the widget's mobile breakpoint (desktop and tablet projects). */
export const isWiderThanMobile = (page: Page): boolean => (page.viewportSize()?.width ?? 0) > MOBILE_MAX_WIDTH;

/**
 * Opens the chat of an entry point and gets a first reply into it, then returns the open chat (a dialog).
 * - basic: opens the drawer and sends `message`.
 * - prompt-box: sends `message` from the panel, which opens the drawer.
 * - launcher: opens the full-screen chat with AI Mode and sends `message`.
 * - embedded: the overview asks `data-query` on its own; "See Results" opens its full-screen chat (`message` is not used).
 */
export const startChat = async (page: Page, entry: Entry, message = 'hello'): Promise<Locator> => {
  switch (entry) {
    case 'basic':
      await openChat(page);
      await sendInChat(page, message);
      break;
    case 'prompt-box':
      await page.getByRole('textbox', { name: 'Type your question' }).fill(message);
      await page.getByRole('button', { name: 'Send message' }).click();
      await expect(chatWindow(page)).toBeVisible();
      break;
    case 'launcher':
      await page.getByRole('button', { name: 'AI Mode' }).click();
      await expect(chatWindow(page)).toBeVisible();
      await sendInChat(page, message);
      break;
    case 'embedded':
      await page.getByRole('button', { name: 'See Results' }).click();
      await expect(chatWindow(page)).toBeVisible();
      break;
    default:
      throw new Error(`Unknown entry ${String(entry)}`);
  }
  return chatWindow(page);
};

/** Makes the mocked assistant answer with `text` followed by one `[[id]]` card marker per product. */
export const replyWithProducts = (api: ApiMock, products: MockProduct[], text = 'Here is what I found.'): void => {
  api.setChatReply({ text: `${text} ${products.map((p) => `[[${p.id}]]`).join(' ')}`, products });
};

/** Product cards inside a container. */
export const productCards = (container: Locator): Locator => container.locator('.wigmix-product-card');

/** A computed CSS property of the first element matching the locator. */
export const cssOf = (locator: Locator, property: string): Promise<string> => locator.first().evaluate(
  (el, prop) => getComputedStyle(el).getPropertyValue(prop),
  property,
);

/** Chat-id storage keys the widget keeps in localStorage (one per placement). */
export const CHAT_ID_STORAGE_PREFIX = 'visenze_shopping_assistant_chat_id_';

/** Rewrites the time of the stored chat id, as if the last activity was `minutesAgo` minutes ago. */
export const ageStoredChat = (page: Page, minutesAgo: number): Promise<number> => page.evaluate(([prefix, minutes]) => {
  let changed = 0;
  Object.keys(localStorage).filter((k) => k.startsWith(prefix as string)).forEach((key) => {
    const stored = JSON.parse(localStorage.getItem(key) as string) as { chatId: string; timestamp: number };
    stored.timestamp = Date.now() - (minutes as number) * 60 * 1000;
    localStorage.setItem(key, JSON.stringify(stored));
    changed += 1;
  });
  return changed;
}, [CHAT_ID_STORAGE_PREFIX, minutesAgo] as const);

/** Waits until the chat has finished handling a reply (no "thinking" dots, input usable again). */
export const waitForReplySettled = async (page: Page, api: ApiMock, requests: number): Promise<void> => {
  await expect.poll(() => api.requestsTo(/\/chat\/shopping-assistant/).length).toBeGreaterThanOrEqual(requests);
  await expect(chatWindow(page).getByRole('textbox', { name: 'Type your question' })).toBeEnabled();
  await page.waitForTimeout(500);
};
