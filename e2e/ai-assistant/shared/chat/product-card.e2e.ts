import { type MockProduct } from '../../../fixtures/api-mocks';
import { expect, test } from '../../../fixtures/test';
import {
  cssOf, ENTRY_ATTRS, productCards, replyWithProducts, startChat,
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

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / product card', () => {
  test('TC-AA-164 by default shows the image, title, price and a struck-through original price, and no discount, cart or wishlist button', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS.basic });

    const chat = await startChat(page, 'basic');

    const sale = productCards(chat).nth(2);
    await expect(sale.locator('.wigmix-product-card-title')).toHaveText('Sale Sneaker');
    await expect(sale.locator('.wigmix-product-card-price')).toHaveText('$30.00');
    await expect(sale.locator('.wigmix-product-card-original-price')).toHaveText('$40.00');
    expect(await cssOf(sale.locator('.wigmix-product-card-original-price'), 'text-decoration-line')).toBe('line-through');
    await expect(sale.locator('.wigmix-product-card-discount')).toHaveCount(0);
    await expect(chat.getByRole('button', { name: 'Add to Cart' })).toHaveCount(0);
    await expect(chat.getByRole('button', { name: /wishlist/i })).toHaveCount(0);
    // The product image is shown (and loaded), in the default 3:4 portrait shape.
    const image = sale.getByRole('img', { name: 'Sale Sneaker' });
    await expect(image).toHaveJSProperty('complete', true);
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    const box = await image.boundingBox();
    expect((box?.height ?? 0) / (box?.width ?? 1)).toBeCloseTo(4 / 3, 1);
    // Without a brand line configured the card has no secondary title text.
    await expect(sale.locator('.wigmix-product-card-secondary-title')).toHaveText('');
  });

  test('TC-AA-165 productCard.price.show false hides the price, the original price and the discount', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productCard: { price: { show: false }, originalPrice: { show: true }, discount: { show: true } } }),
    });

    const chat = await startChat(page, 'basic');

    await expect(productCards(chat)).toHaveCount(3);
    await expect(chat.locator('.wigmix-product-card-price, .wigmix-product-card-original-price, .wigmix-product-card-discount')).toHaveCount(0);
    await expect(productCards(chat).nth(2)).toContainText('Sale Sneaker');
    await expect(productCards(chat).nth(2)).not.toContainText('$');
  });

  test('TC-AA-166 productCard.originalPrice.show false hides only the original price', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ productCard: { originalPrice: { show: false } } }) });

    const chat = await startChat(page, 'basic');

    const sale = productCards(chat).nth(2);
    await expect(sale.locator('.wigmix-product-card-price')).toHaveText('$30.00');
    await expect(sale.locator('.wigmix-product-card-original-price')).toHaveCount(0);
    await expect(sale).not.toContainText('$40.00');
  });

  test('TC-AA-167 productCard.originalPrice position BEFORE and strikethrough false', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productCard: { originalPrice: { show: true, position: 'BEFORE', strikethrough: false } } }),
    });

    const chat = await startChat(page, 'basic');

    const prices = productCards(chat).nth(2).locator('.wigmix-product-card-price-row');
    // BEFORE: the original price comes first, then the current price (by default it is the other way round).
    await expect(prices).toHaveText('$40.00$30.00');
    expect(await cssOf(prices.locator('.wigmix-product-card-original-price'), 'text-decoration-line')).toBe('none');
  });

  test('TC-AA-168 productCard.discount.show shows the discount as a percentage', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ productCard: { discount: { show: true, showPercentage: true } } }) });

    const chat = await startChat(page, 'basic');

    await expect(productCards(chat).nth(2).locator('.wigmix-product-card-discount')).toHaveText('25% off');
    // Products without an original price have no discount.
    await expect(productCards(chat).nth(0).locator('.wigmix-product-card-discount')).toHaveCount(0);
  });

  test('TC-AA-169 productCard.discount showPercentage false shows the amount, and rounding rounds it', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [{ id: 'pid-3', title: 'Sale Sneaker', price: 33, originalPrice: 50 }]);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productCard: { discount: { show: true, showPercentage: false, rounding: 5 } } }),
    });

    const chat = await startChat(page, 'basic');

    // 50 - 33 = 17, rounded to the nearest 5 = 15.
    await expect(productCards(chat).locator('.wigmix-product-card-discount')).toHaveText('$15.00 off');
  });

  test('TC-AA-170 productCard.price.hideDecimal and originalPrice.hideDecimal drop the cents', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productCard: { price: { hideDecimal: true }, originalPrice: { hideDecimal: true } } }),
    });

    const chat = await startChat(page, 'basic');

    const sale = productCards(chat).nth(2);
    await expect(sale.locator('.wigmix-product-card-price')).toHaveText('$30');
    await expect(sale.locator('.wigmix-product-card-original-price')).toHaveText('$40');
    await expect(productCards(chat).nth(0)).toContainText('$10');
    await expect(productCards(chat).nth(0)).not.toContainText('$10.00');
  });

  test('TC-AA-171 productCard price, originalPrice and discount colors are applied', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, THREE);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({
        productCard: {
          price: { fontColor: '#008000' },
          originalPrice: { fontColor: '#0000ff' },
          discount: { show: true, fontColor: '#ff00ff' },
        },
      }),
    });

    const chat = await startChat(page, 'basic');

    const sale = productCards(chat).nth(2);
    expect(await cssOf(sale.locator('.wigmix-product-card-price'), 'color')).toBe('rgb(0, 128, 0)');
    expect(await cssOf(sale.locator('.wigmix-product-card-original-price'), 'color')).toBe('rgb(0, 0, 255)');
    expect(await cssOf(sale.locator('.wigmix-product-card-discount'), 'color')).toBe('rgb(255, 0, 255)');
  });

  test('TC-AA-172 productCard.title.show false hides the title and secondaryTitle.show shows the brand', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL]);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productCard: { title: { show: false }, secondaryTitle: { show: true, fieldSource: 'brand' } } }),
    });

    const chat = await startChat(page, 'basic');

    const card = productCards(chat).first();
    await expect(card.locator('.wigmix-product-card-secondary-title')).toHaveText('E2E Brand');
    await expect(card.locator('.wigmix-product-card-title')).toHaveText('');
    await expect(card).not.toContainText('Trail Runner');
  });

  test('TC-AA-173 productCard.addToCart.enable shows an Add to Cart button on each card that calls onAddToCartToggle', async ({ page, api, loadWidget, callbacks }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productCard: { addToCart: { enable: true } } }),
      callbacks: ['onAddToCartToggle'],
    });

    const chat = await startChat(page, 'basic');

    await expect(chat.getByRole('button', { name: 'Add to Cart' })).toHaveCount(2);
    await chat.getByRole('button', { name: 'Add to Cart' }).nth(1).click();
    await expect.poll(() => callbacks.filter((c) => c.name === 'onAddToCartToggle')).toHaveLength(1);
    expect(callbacks.find((c) => c.name === 'onAddToCartToggle')?.args.slice(0, 2)).toEqual([true, 'pid-2']);
  });

  test('TC-AA-174 productCard.openLinksInNewTab opens product links in a new tab', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL]);
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ productCard: { openLinksInNewTab: true } }) });

    const chat = await startChat(page, 'basic');

    const link = productCards(chat).first().getByRole('link');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('TC-AA-175 productCard.addToWishlist.enable shows a wishlist button that calls onAddToWishlistToggle', async ({ page, api, loadWidget, callbacks }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({ productCard: { addToWishlist: { enable: true } } }),
      callbacks: ['onAddToWishlistToggle'],
    });

    const chat = await startChat(page, 'basic');

    await expect(chat.getByRole('button', { name: 'Add to wishlist' })).toHaveCount(2);
    await chat.getByRole('button', { name: 'Add to wishlist' }).first().click();
    await expect.poll(() => callbacks.filter((c) => c.name === 'onAddToWishlistToggle')).toHaveLength(1);
    expect(callbacks.find((c) => c.name === 'onAddToWishlistToggle')?.args.slice(0, 2)).toEqual([true, 'pid-1']);
  });

  test('TC-AA-176 productCard.imageAspectRatio changes the shape of the product image', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL]);
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ productCard: { imageAspectRatio: '1 / 1' } }) });

    const chat = await startChat(page, 'basic');

    const box = await productCards(chat).first().getByRole('img', { name: 'Trail Runner' }).boundingBox();
    expect((box?.height ?? 0) / (box?.width ?? 1)).toBeCloseTo(1, 1);
  });
});
