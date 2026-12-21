import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow, openChat, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

// Screenshot comparisons: each test puts the widget in a known state and compares it with the approved picture in
// e2e/ai-assistant/__screenshots__/<project>/. Run with `npm run e2e -- ai-assistant --visual` (inside Docker, so fonts
// and rendering are identical everywhere). After an intended UI change: `--visual --update`, then review the new PNGs.

const PRODUCTS = [
  { id: 'pid-1', title: 'Trail Runner', price: 120 },
  { id: 'pid-2', title: 'Hiking Boot', price: 160, originalPrice: 200 },
  { id: 'pid-3', title: 'Rain Jacket', price: 90 },
];

test.describe('ai-assistant / appearance', () => {

  test.describe(() => {
    test.use({ allowedErrors: /Failed to load resource|Chat reply failed/ });

    test('TC-AA-26 error message after a server error', { tag: '@visual' }, async ({ page, api, loadWidget }) => {
      api.setChatReply({ status: 500 });
      await loadWidget({ attrs: { 'data-entry': 'basic' } });

      await openChat(page);
      await sendInChat(page, 'hello');
      await expect(bubble(page, 'The system encountered a temporary error.')).toBeVisible();

      await expect(page).toHaveScreenshot('chat-error.png');
    });
  });

  test('TC-AA-21 chat with a reply, suggestions and products', { tag: '@visual' }, async ({ page, api, loadWidget }) => {
    // Known failure: until the widget bug "a finished reply is shown twice" is fixed (see TC-AA-10), this fails in two ways:
    // no baseline exists yet, and a baseline taken today would show the duplicate. After the fix, create it with
    // `npm run e2e -- ai-assistant --visual --update` and check that the reply appears once.
    api.setChatReply({ text: 'Here are three picks for wet trails. [[pid-1]] [[pid-2]] [[pid-3]] ((Show waterproof only)) ((Under $100))', products: PRODUCTS });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'shoes for wet trails');
    await expect(chatWindow(page).getByText('Rain Jacket')).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: 'Under $100' })).toBeVisible();

    await expect(page).toHaveScreenshot('chat-with-products.png');
  });

  test('TC-AA-24 full-screen chat opened from AI Mode', { tag: '@visual' }, async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await page.getByRole('button', { name: 'AI Mode' }).click();
    await expect(chatWindow(page)).toBeVisible();

    await expect(page).toHaveScreenshot('fullscreen-chat.png');
  });

  test('TC-AA-27 empty chat in dark mode', { tag: '@visual' }, async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { generalLayout: { darkModeDefault: true } } } });

    await openChat(page);

    await expect(page).toHaveScreenshot('chat-dark-mode.png');
  });
});
