import { TEST_TRAFFIC_SOURCE } from '../../fixtures/api-mocks';
import { backendResponse } from '../../fixtures/live';
import { expect, test } from '../../fixtures/test';
import { productCards } from '../chat-helpers';
import { chatWindow, openChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / real backend', () => {
  test('TC-AA-50 the chat answers a real question', { tag: '@live' }, async ({ page, loadWidget, live }) => {
    test.skip(!live.testData.query, 'Add testData.query for ai-assistant in e2e/credentials.json.');
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    const response = backendResponse(page, /chat\/shopping-assistant/);
    await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill(live.testData.query!);
    await chatWindow(page).getByRole('button', { name: 'Send message' }).click();

    expect((await response).ok(), 'the real backend answered').toBe(true);
    await expect(chatWindow(page).getByRole('status')).not.toBeEmpty({ timeout: 60_000 }); // the reply arrived
  });

  // The next two look at what a shopper sees for REAL products. The real catalog changes, so they do not compare with an approved
  // picture: they check that the cards and their images show, and attach screenshots to the report to look at.
  test('TC-AA-53 real products show their cards and images', { tag: '@live' }, async ({ page, loadWidget, live }, testInfo) => {
    test.skip(!live.testData.query, 'Add testData.query for ai-assistant in e2e/credentials.json.');
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill(live.testData.query!);
    await chatWindow(page).getByRole('button', { name: 'Send message' }).click();

    const cards = productCards(chatWindow(page));
    await expect(cards.first()).toBeVisible({ timeout: 60_000 });
    await expect(chatWindow(page).getByRole('status')).toContainText('products found', { timeout: 60_000 });
    // every product picture has loaded (a broken or blocked image has no width)
    const images = cards.locator('img');
    await expect.poll(async () => images.evaluateAll((els) => els.filter((el) => !(el as HTMLImageElement).complete || (el as HTMLImageElement).naturalWidth === 0).length), { timeout: 30_000 }).toBe(0);
    expect(await images.count(), 'at least one product picture').toBeGreaterThan(0);

    await testInfo.attach('real products', { body: await chatWindow(page).screenshot(), contentType: 'image/png' });
  });

  test('TC-AA-54 real products in a carousel scroll with the Previous and Next buttons', { tag: '@live' }, async ({ page, loadWidget, live }, testInfo) => {
    test.skip(!live.testData.query, 'Add testData.query for ai-assistant in e2e/credentials.json.');
    await page.emulateMedia({ reducedMotion: 'reduce' }); // scrolling is instant
    const carousel = { productsPerRow: 2, marginHorizontal: 8, marginVertical: 0, horizontalScroll: true };
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: { customizations: { productGrid: { mobile: carousel, tablet: carousel, desktop: carousel } } } });

    await openChat(page);
    await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill(live.testData.query!);
    await chatWindow(page).getByRole('button', { name: 'Send message' }).click();

    const chat = chatWindow(page);
    await expect(chat.getByRole('status')).toContainText('products found', { timeout: 60_000 });
    test.skip(await productCards(chat).count() <= 2, 'The real answer has too few products to scroll: try another testData.query.');
    await testInfo.attach('carousel: start', { body: await chat.screenshot(), contentType: 'image/png' });

    await expect(chat.getByRole('button', { name: 'Next products' })).toBeVisible();
    await chat.getByRole('button', { name: 'Next products' }).click();
    await expect(chat.getByRole('button', { name: 'Previous products' })).toBeVisible();
    await testInfo.attach('carousel: after Next', { body: await chat.screenshot(), contentType: 'image/png' });

    const tops = await productCards(chat).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size, 'all cards stay on one row').toBe(1);
  });

  test('TC-AA-55 every real-backend call is marked as test traffic with vtt_source', { tag: '@live' }, async ({ page, api, loadWidget, live }) => {
    test.skip(!live.testData.query, 'Add testData.query for ai-assistant in e2e/credentials.json.');
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    const response = backendResponse(page, /chat\/shopping-assistant/);
    await chatWindow(page).getByRole('textbox', { name: 'Type your question' }).fill(live.testData.query!);
    await chatWindow(page).getByRole('button', { name: 'Send message' }).click();
    const answered = await response;
    expect(answered.ok(), 'the real backend answered').toBe(true);
    expect(new URL(answered.url()).searchParams.get('vtt_source'), 'the chat call that was sent').toBe(TEST_TRAFFIC_SOURCE);

    expect(api.sentUrls?.length, 'the widget made backend calls').toBeGreaterThan(0);
    api.sentUrls?.forEach((url) => expect(url, 'every backend call says it is a test').toContain(`vtt_source=${TEST_TRAFFIC_SOURCE}`));
  });
});
