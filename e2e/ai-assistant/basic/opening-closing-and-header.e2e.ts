
import { expect, test } from '../../fixtures/test';
import { chatHeading, openFrom, trigger } from '../drawer-helpers';
import { bubble, chatWindow, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };

test.describe('ai-assistant / drawer / opening, closing and header', () => {
  test('TC-AA-211 the drawer is a modal dialog titled "Shopping Assistant" by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC });

    await openFrom(page);

    await expect(chatWindow(page)).toHaveAttribute('aria-modal', 'true');
    await expect(chatHeading(page)).toHaveText('Shopping Assistant');
    await expect(chatWindow(page)).toHaveAccessibleName('Shopping Assistant');
  });

  test('TC-AA-212 the close button closes the drawer and returns focus to the trigger button', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC });
    await openFrom(page);

    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();

    await expect(chatWindow(page)).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
  });

  test('TC-AA-213 Escape closes the drawer and returns focus to the trigger button', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC });
    await openFrom(page);

    await page.keyboard.press('Escape');

    await expect(chatWindow(page)).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
  });

  test('TC-AA-214 closing and reopening the drawer keeps the conversation', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Remember this answer.' });
    await loadWidget({ attrs: BASIC });
    await openFrom(page);
    await sendInChat(page, 'hello there');
    await expect(bubble(page, 'Remember this answer.')).toBeVisible();

    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
    await expect(chatWindow(page)).toHaveCount(0);
    await openFrom(page);

    await expect(bubble(page, 'Remember this answer.')).toBeVisible();
    await expect(bubble(page, 'hello there')).toBeVisible();
  });

  test('TC-AA-215 "Start new chat" is only offered once the conversation has started', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC });
    await openFrom(page);

    await expect(chatWindow(page).getByRole('button', { name: 'Start new chat' })).toHaveCount(0);
    await sendInChat(page, 'hi');

    await expect(chatWindow(page).getByRole('button', { name: 'Start new chat' })).toBeVisible();
  });

  test('TC-AA-216 "Start new chat" clears the conversation and the next message starts a new chat', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'First answer.', chatId: 'chat-a' });
    await loadWidget({ attrs: BASIC });
    await openFrom(page);
    await sendInChat(page, 'first question');
    await expect(bubble(page, 'First answer.')).toBeVisible();

    await chatWindow(page).getByRole('button', { name: 'Start new chat' }).click();

    await expect(chatWindow(page).getByText('first question')).toHaveCount(0);
    await expect(chatWindow(page).getByText('First answer.')).toHaveCount(0);
    await expect(chatWindow(page).getByRole('button', { name: 'Start new chat' })).toHaveCount(0);
    api.setChatReply({ text: 'Second answer.', chatId: 'chat-b' });
    await sendInChat(page, 'second question');
    await expect(bubble(page, 'Second answer.')).toBeVisible();
  });

  // KNOWN WIDGET BUG: the host page is not hidden from assistive technology while the side drawer is open (no body child gets
  // aria-hidden). useHidePageBehindModal(isDrawerOpen, titleId, root) in AssistantSurface looks for the dialog inside the surface's
  // own shadow root, but ViSenzeModal portals the dialog into a separate body-level shadow root (visenze-widget-modal-portal-*), so it is never found.
  test('TC-AA-217 the page behind the open drawer is hidden from assistive technology', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, extraHtml: '<p id="host-copy">Host page content</p>' });

    await openFrom(page);

    await expect(page.locator('.e2e-widget')).toHaveAttribute('aria-hidden', 'true');
    await page.keyboard.press('Escape');
    await expect(chatWindow(page)).toHaveCount(0);
    await expect(page.locator('.e2e-widget')).not.toHaveAttribute('aria-hidden', 'true');
  });
});
