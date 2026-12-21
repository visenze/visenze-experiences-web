import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, productId, test } from '../../fixtures/test';
import { bubble, bubbles, chatWindow } from '../helpers';
import { boxInput, boxSend, panel } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

// Product ids for the follow-up tests: made up with the mocked backend, a real catalog product with the real one (--real).
const PID_293 = productId('pid-5');
const PID_297 = productId('pid-8');

const PB = { 'data-entry': 'prompt-box' };
const CHAT = /\/chat\/shopping-assistant/;

const isNarrow = (width: number | undefined): boolean => (width ?? 1280) <= 1024;

test.describe('ai-assistant / prompt box / chat drawer and shared conversation', () => {
  test('TC-AA-290 opens the chat on the right by default, filling the screen on tablet and phone', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB });

    await boxInput(page).fill('hello');
    await boxSend(page).click();
    await expect(chatWindow(page)).toBeVisible();

    const width = page.viewportSize()!.width;
    const box = (await chatWindow(page).boundingBox())!;
    if (isNarrow(width)) {
      expect(box.x).toBeLessThanOrEqual(1);
      expect(box.width).toBeGreaterThanOrEqual(width - 1);
    } else {
      expect(box.width).toBeLessThan(width);
      expect(box.x + box.width).toBeGreaterThanOrEqual(width - 1);
    }
  });

  test('TC-AA-291 opens the chat on the left with chatPosition left (still full screen on tablet and phone)', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: { customizations: { aiAssistant: { chatPosition: 'left' } } } });

    await boxInput(page).fill('hello');
    await boxSend(page).click();
    await expect(chatWindow(page)).toBeVisible();

    const width = page.viewportSize()!.width;
    const box = (await chatWindow(page).boundingBox())!;
    expect(box.x).toBeLessThanOrEqual(1);
    if (isNarrow(width)) {
      expect(box.width).toBeGreaterThanOrEqual(width - 1);
    } else {
      expect(box.width).toBeLessThan(width);
    }
  });

  test('TC-AA-292 sends with the send button, shows the shopper message and the reply, and clears the box', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Button works.' });
    await loadWidget({ attrs: PB });

    await boxInput(page).fill('via button');
    await boxSend(page).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(chatWindow(page).getByText('via button').first()).toBeVisible();
    await expect(bubble(page, 'Button works.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('via button');
    await expect(boxInput(page)).toHaveValue('');
  });

  test('TC-AA-293 keeps the pid for follow-up questions typed in the chat', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': PID_293 } });

    await boxInput(page).fill('first');
    await boxSend(page).click();
    await expect(chatWindow(page)).toBeVisible();
    await expect.poll(() => api.requestsTo(CHAT).length).toBe(1);

    await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill('second');
    await chatWindow(page).getByRole('button', { name: 'Send message' }).click();

    await expect.poll(() => api.requestsTo(CHAT).length).toBe(2);
    expect(lastChatParams(api)?.get('q')).toBe('second');
    expect(lastChatParams(api)?.get('pid')).toBe(PID_293);
  });

  test('TC-AA-294 sends the new pid after the host page changes data-pid', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-old' } });

    await page.evaluate(() => document.querySelector('.e2e-widget')?.setAttribute('data-pid', 'pid-new'));
    await boxInput(page).fill('which product is this');
    await boxSend(page).click();

    await expect.poll(() => api.requestsTo(CHAT).length).toBe(1);
    expect(lastChatParams(api)?.get('pid')).toBe('pid-new');
  });

  test('TC-AA-295 offers "Start new chat" in the panel only once a conversation exists, and it clears the conversation', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'First answer.' });
    await loadWidget({ attrs: PB });
    const newChat = panel(page).getByRole('button', { name: 'Start new chat' });
    await expect(newChat).toHaveCount(0);

    await boxInput(page).fill('hello');
    await boxSend(page).click();
    await expect(bubble(page, 'First answer.')).toBeVisible();
    const firstChatId = lastChatParams(api)?.get('chat_id');
    expect(firstChatId).toBeTruthy();
    // the open drawer covers the panel: close it to use the panel's button
    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
    await expect(chatWindow(page)).toHaveCount(0);

    await expect(newChat).toBeVisible();
    await newChat.click();
    await expect(newChat).toHaveCount(0);
    await boxInput(page).fill('fresh start');
    await boxSend(page).click();
    await expect(chatWindow(page)).toBeVisible();
    await expect(bubbles(page, 'First answer.').first()).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('fresh start');
    // a new conversation: the request carries a different chat id from the first one
    expect(lastChatParams(api)?.get('chat_id')).toBeTruthy();
    expect(lastChatParams(api)?.get('chat_id')).not.toBe(firstChatId);
  });

  test('TC-AA-296 shares one conversation with a basic entry on the same page', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Shared answer.' });
    await loadWidget({ elements: [{ 'data-entry': 'basic' }, { ...PB, 'data-pid': 'pid-3' }] });

    await boxInput(page).fill('from the box');
    await boxSend(page).click();
    await expect(chatWindow(page)).toBeVisible();
    await expect(bubble(page, 'Shared answer.')).toBeVisible();
    await expect(chatWindow(page)).toHaveCount(1);
    const firstChatId = lastChatParams(api)?.get('chat_id');
    expect(firstChatId).toBeTruthy();
    await expect.poll(() => api.requestsTo(CHAT).length).toBe(1);

    // close the chat and reopen it from the basic entry: the same conversation is there
    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
    await expect(chatWindow(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Style Assistant' }).click();
    await expect(chatWindow(page)).toBeVisible();
    await expect(chatWindow(page).getByText('from the box').first()).toBeVisible();
    await expect(bubble(page, 'Shared answer.')).toBeVisible();

    await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill('and a follow-up');
    await chatWindow(page).getByRole('button', { name: 'Send message' }).click();
    await expect.poll(() => api.requestsTo(CHAT).length).toBe(2);
    // the follow-up continues the conversation the box started (the mock's chat id)
    expect(lastChatParams(api)?.get('chat_id')).toBe(firstChatId);
  });

  test('TC-AA-297 keeps the panel usable after the chat is closed and continues the same conversation', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': PID_297 } });

    await boxInput(page).fill('first question');
    await boxSend(page).click();
    await expect(chatWindow(page)).toBeVisible();
    await expect.poll(() => api.requestsTo(CHAT).length).toBe(1);
    const firstChatId = lastChatParams(api)?.get('chat_id');
    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
    await expect(chatWindow(page)).toHaveCount(0);

    await expect(boxInput(page)).toBeEnabled();
    await boxInput(page).fill('second question');
    await boxInput(page).press('Enter');
    await expect(chatWindow(page)).toBeVisible();
    await expect.poll(() => api.requestsTo(CHAT).length).toBe(2);
    expect(lastChatParams(api)?.get('q')).toBe('second question');
    expect(lastChatParams(api)?.get('pid')).toBe(PID_297);
    expect(lastChatParams(api)?.get('chat_id')).toBe(firstChatId);
    await expect(chatWindow(page).getByText('first question').first()).toBeVisible();
  });

  // KNOWN WIDGET BUG: after the chat has been opened and closed twice, the prompt box's text box stays disabled for good, so the shopper
  // cannot ask a third question from the panel (the box is only usable before a session exists or while the session allows input).
  test('TC-AA-298 lets the shopper ask again from the panel after closing the chat several times', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-8' } });

    for (let round = 1; round <= 3; round += 1) {
      await boxInput(page).fill(`question ${round}`, { timeout: 5000 });
      await boxSend(page).click();
      await expect(chatWindow(page)).toBeVisible();
      await expect.poll(() => api.requestsTo(CHAT).length).toBe(round);
      await page.waitForTimeout(1000);
      await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
      await expect(chatWindow(page)).toHaveCount(0);
    }
  });
});
