import { lastChatParams, type MockProduct } from '../../../fixtures/api-mocks';
import { expect, test } from '../../../fixtures/test';
import {
  ENTRY_ATTRS, productCards, replyWithProducts, startChat,
} from '../../chat-helpers';

test.use({ widget: 'ai-assistant' });

// The chat conversation itself and the product UI inside it, for every entry that opens a chat:
//  - basic and prompt-box open the side drawer (a full-screen sheet on tablet and phone),
//  - launcher and embedded ("See Results") open the full-screen chat.
// Texts are the widget's English defaults (src/official-widgets/ai-assistant/default-config.ts, src/common/locales/locale.ts).

const TRAIL: MockProduct = { id: 'pid-1', title: 'Trail Runner', price: 10 };
const BOOT: MockProduct = { id: 'pid-2', title: 'Hiking Boot', price: 20 };
const SALE: MockProduct = { id: 'pid-3', title: 'Sale Sneaker', price: 30, originalPrice: 40 };
const THREE = [TRAIL, BOOT, SALE];
const SIX: MockProduct[] = Array.from({ length: 6 }, (_unused, i) => ({ id: `pid-${i + 1}`, title: `Item ${i + 1}`, price: 10 + i }));

/** Same value for the three viewports a per-breakpoint customization (productGrid) is set for. */
const forEveryBreakpoint = <T>(value: T): { mobile: T; tablet: T; desktop: T } => ({ mobile: value, tablet: value, desktop: value });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / recommended products', () => {
  test('TC-AA-156 basic drawer: shows the recommended products with their title, price and link', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS.basic });

    const chat = await startChat(page, 'basic');

    const cards = productCards(chat);
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('Trail Runner');
    await expect(cards.nth(0)).toContainText('$10.00');
    await expect(cards.nth(1)).toContainText('Hiking Boot');
    await expect(cards.nth(0).getByRole('link')).toHaveAttribute('href', 'https://shop.test/product/pid-1');
  });

  test('TC-AA-157 prompt-box: products recommended to a question asked in the panel show in the drawer', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS['prompt-box'] });

    const chat = await startChat(page, 'prompt-box', 'Is there something similar?');

    await expect(productCards(chat)).toHaveCount(3);
    await expect(productCards(chat).nth(1)).toContainText('Hiking Boot');
    expect(lastChatParams(api)?.get('pid')).toBe('pid-42');
  });

  test('TC-AA-158 launcher: shows the products in the full-screen chat and clicking one calls onProductClick', async ({ page, api, loadWidget, callbacks }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS.launcher, callbacks: ['onProductClick'] });

    const chat = await startChat(page, 'launcher');

    await expect(productCards(chat)).toHaveCount(3);
    await chat.getByText('Hiking Boot').click();
    await expect.poll(() => callbacks.filter((c) => c.name === 'onProductClick')).toHaveLength(1);
    expect(String(callbacks.find((c) => c.name === 'onProductClick')?.args[2])).toContain('/product/pid-2');
  });

  test('TC-AA-159 embedded: the overview has no product cards, "See Results" opens the full-screen chat with them', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS.embedded });
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();
    await expect(productCards(page.locator('body'))).toHaveCount(0);

    const chat = await startChat(page, 'embedded');

    await expect(productCards(chat)).toHaveCount(3);
    await expect(chat.getByText('Sale Sneaker')).toBeVisible();
  });

  test('TC-AA-160 announces "N products found" to screen readers', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS.basic });

    const chat = await startChat(page, 'basic');

    await expect(productCards(chat)).toHaveCount(3);
    await expect(chat.getByRole('status')).toContainText('3 products found');
  });

  test('TC-AA-161 productGrid.horizontalScroll puts the products in one row with Previous/Next products buttons', async ({ page, api, loadWidget }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // scrolling is instant, so there is nothing to wait for
    replyWithProducts(api, SIX);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productGrid: forEveryBreakpoint({ productsPerRow: 2, marginHorizontal: 8, marginVertical: 0, horizontalScroll: true }) }),
    });

    const chat = await startChat(page, 'basic');

    await expect(productCards(chat)).toHaveCount(6);
    // At the start there is nothing before the first card.
    await expect(chat.getByRole('button', { name: 'Next products' })).toBeVisible();
    await expect(chat.getByRole('button', { name: 'Previous products' })).toHaveCount(0);
    await chat.getByRole('button', { name: 'Next products' }).click();
    await expect(chat.getByRole('button', { name: 'Previous products' })).toBeVisible();
    await chat.getByRole('button', { name: 'Previous products' }).click();
    await expect(chat.getByRole('button', { name: 'Previous products' })).toHaveCount(0);
    // All cards stay on one line.
    const tops = await productCards(chat).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  });

  test('TC-AA-162 without horizontalScroll the products wrap in a grid and there are no scroll buttons', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, SIX);
    await loadWidget({ attrs: ENTRY_ATTRS.basic });

    const chat = await startChat(page, 'basic');

    await expect(productCards(chat)).toHaveCount(6);
    await expect(chat.getByRole('button', { name: 'Next products' })).toHaveCount(0);
    await expect(chat.getByRole('button', { name: 'Previous products' })).toHaveCount(0);
    const tops = await productCards(chat).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBeGreaterThan(1);
  });

  test('TC-AA-163 productGrid.productsPerRow sets how many products sit side by side', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, SIX);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productGrid: forEveryBreakpoint({ productsPerRow: 3, marginHorizontal: 8, marginVertical: 8 }) }),
    });

    const chat = await startChat(page, 'basic');

    await expect(productCards(chat)).toHaveCount(6);
    const tops = await productCards(chat).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(tops.filter((top) => top === tops[0])).toHaveLength(3);
  });
});
