import type { Locator, Page } from '@playwright/test';

/** The inline prompt-box panel (a labelled region; its label is the title, "Ask AI about this product" by default). */
export const panel = (page: Page, title = 'Ask AI about this product'): Locator => page.getByRole('region', { name: title });

/** The text box inside the panel (the open chat drawer has its own box with the same label). */
export const boxInput = (page: Page, title?: string): Locator => panel(page, title).getByRole('textbox', { name: 'Type your question' });

/** The send button inside the panel. */
export const boxSend = (page: Page, title?: string): Locator => panel(page, title).getByRole('button', { name: 'Send message' });

/** Logo images inside the panel (they are decorative, so they have no accessible role). */
export const logos = (page: Page, title?: string): Locator => panel(page, title).locator('img.wigmix-entry-logo, img');

/** Tiny logo served by the mocked CDN (a transparent pixel). */
export const LOGO_URL = 'https://cdn.visenze.com/e2e/logo.png';
export const SEND_ICON_URL = 'https://cdn.visenze.com/e2e/send-icon.png';

/** Mounts a prompt-box config shortcut. */
export const promptBoxConfig = (promptBox: Record<string, unknown>, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  customizations: { aiAssistant: { promptBox }, ...extra },
});
