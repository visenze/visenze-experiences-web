import path from 'node:path';
import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow, openChat, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / conversation features', () => {
  test('TC-AA-13 shows suggested replies and sends one when clicked', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'What is the occasion? ((For a wedding)) ((For the office))' });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'I need a dress');
    api.setChatReply({ text: 'Here are some wedding guest dresses.' });
    await chatWindow(page).getByRole('button', { name: 'For a wedding' }).click();

    await expect(bubble(page, 'Here are some wedding guest dresses.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('For a wedding');
  });

  test('TC-AA-14 an add-to-cart action in a reply calls onAddToCartToggle', async ({ page, api, loadWidget, callbacks }) => {
    api.setChatReply({ text: 'Added it to your cart. [[pid-1]] <<ADD_TO_CART:pid-1>>', products: [{ id: 'pid-1', title: 'Trail Runner' }] });
    await loadWidget({ attrs: { 'data-entry': 'basic' }, callbacks: ['onAddToCartToggle'] });

    await openChat(page);
    await sendInChat(page, 'add the trail runner to my cart');

    await expect(bubble(page, 'Added it to your cart.')).toBeVisible();
    expect(callbacks).toContainEqual({ name: 'onAddToCartToggle', args: [true, 'pid-1'] });
  });

  test('TC-AA-15 sends an image as soon as the shopper picks one', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Nice jacket. Here are similar ones.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await chatWindow(page).locator('input[type="file"]').setInputFiles(path.join(__dirname, '../fixtures/assets/jacket.png'));

    await expect(chatWindow(page).getByRole('img', { name: 'Uploaded image' })).toBeVisible();
    await expect(bubble(page, 'Nice jacket. Here are similar ones.')).toBeVisible();
    const [chatRequest] = api.requestsTo(/\/chat\/shopping-assistant/);
    expect(chatRequest?.postDataBuffer()?.toString('latin1')).toContain('name="image"');
  });

  test('TC-AA-16 restores the conversation after the page reloads', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Remember me after a reload.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'first question');
    await expect(bubble(page, 'Remember me after a reload.')).toBeVisible();

    await page.reload();
    await openChat(page);

    await expect(bubble(page, 'first question')).toBeVisible();
    await expect(bubble(page, 'Remember me after a reload.')).toBeVisible();
    expect(api.requestsTo(/\/chat\/history/).length).toBeGreaterThan(0);
  });

  test('TC-AA-17 uses the page language (Spanish)', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { languageSettings: { locale: 'es' } } });

    await expect(page.getByRole('button', { name: 'Asistente de estilo' })).toBeVisible();
  });
});
