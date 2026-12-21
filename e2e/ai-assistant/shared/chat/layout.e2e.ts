import { type MockProduct } from '../../../fixtures/api-mocks';
import { expect, test } from '../../../fixtures/test';
import {
  cssOf, isWiderThanMobile, productCards, replyWithProducts, startChat,
} from '../../chat-helpers';
import { chatWindow, sendInChat } from '../../helpers';

test.use({ widget: 'ai-assistant' });

// The chat conversation itself and the product UI inside it, for every entry that opens a chat:
//  - basic and prompt-box open the side drawer (a full-screen sheet on tablet and phone),
//  - launcher and embedded ("See Results") open the full-screen chat.
// Texts are the widget's English defaults (src/official-widgets/ai-assistant/default-config.ts, src/common/locales/locale.ts).

const TRAIL: MockProduct = { id: 'pid-1', title: 'Trail Runner', price: 10 };
const BOOT: MockProduct = { id: 'pid-2', title: 'Hiking Boot', price: 20 };

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / layout', () => {
  test('TC-AA-150 launcher chat is a single column with the products inline by default (chatlayout)', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    const chat = await startChat(page, 'launcher');

    await expect(productCards(chat.getByRole('log'))).toHaveCount(2);
    await expect(chat.getByTestId('asl-split-layout')).toHaveCount(0);
  });

  test('TC-AA-151 splitlayout shows the products in their own pane next to the chat (tablet and desktop only)', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: customizations({ chatbot: { layout: 'splitlayout' } }) });
    await page.getByRole('button', { name: 'AI Mode' }).click();
    const chat = chatWindow(page);

    // Before any result exists it looks like the single-column chat.
    await expect(chat.getByTestId('asl-split-layout')).toHaveCount(0);
    await sendInChat(page, 'shoes');

    if (isWiderThanMobile(page)) {
      await expect(chat.getByTestId('asl-split-layout')).toBeVisible();
      // The cards live in the products pane; the chat column only says how many results there are.
      await expect(productCards(chat.getByRole('log'))).toHaveCount(0);
      await expect(chat.getByRole('button', { name: '↳ 2 results shown' })).toBeVisible();
      await expect(productCards(chat)).toHaveCount(2);
      await expect(chat.getByText('Trail Runner')).toBeVisible();
      // Default chat pane width: 400px.
      expect((await chat.getByTestId('asl-split-chat-pane').boundingBox())?.width).toBeCloseTo(400, 0);
    } else {
      await expect(productCards(chat.getByRole('log'))).toHaveCount(2);
      await expect(chat.getByTestId('asl-split-layout')).toHaveCount(0);
    }
  });

  test('TC-AA-152 splitLayout.paneWidth sets the width of the chat pane', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({
      attrs: { 'data-entry': 'launcher' },
      config: customizations({ chatbot: { layout: 'splitlayout', splitLayout: { paneWidth: 520 } } }),
    });

    const chat = await startChat(page, 'launcher');

    if (isWiderThanMobile(page)) {
      await expect(chat.getByTestId('asl-split-layout')).toBeVisible();
      expect((await chat.getByTestId('asl-split-chat-pane').boundingBox())?.width).toBeCloseTo(520, 0);
    } else {
      // Below the mobile breakpoint the split layout never engages, so there is no pane to size.
      await expect(chat.getByTestId('asl-split-layout')).toHaveCount(0);
    }
  });

  test('TC-AA-153 splitLayout.divider styles the line between the chat and the products', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({
      attrs: { 'data-entry': 'launcher' },
      config: customizations({ chatbot: { layout: 'splitlayout', splitLayout: { divider: { width: 6, color: '#ff0000', colorDark: '#00ff00' } } } }),
    });

    const chat = await startChat(page, 'launcher');

    if (isWiderThanMobile(page)) {
      const pane = chat.getByTestId('asl-split-chat-pane');
      await expect(pane).toBeVisible();
      expect(await cssOf(pane, 'border-right-width')).toBe('6px');
      expect(await cssOf(pane, 'border-right-color')).toBe('rgb(255, 0, 0)');
    } else {
      await expect(chat.getByTestId('asl-split-layout')).toHaveCount(0);
    }
  });

  test('TC-AA-154 splitlayout shows a loading skeleton in the products pane until the products arrive', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({ attrs: { 'data-entry': 'launcher' }, config: customizations({ chatbot: { layout: 'splitlayout' } }) });
    // Hold the reply back until the test lets it through (this route runs first, then hands over to the mocked backend).
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await page.route(/\/chat\/shopping-assistant/, async (route) => {
      await gate;
      await route.fallback();
    });

    const chat = await startChat(page, 'launcher', 'shoes');

    if (isWiderThanMobile(page)) {
      await expect(chat.getByTestId('asl-product-grid-skeleton')).toBeVisible();
      await expect(chat.getByRole('status').filter({ hasText: 'Loading results' })).toHaveCount(1);
      await expect(productCards(chat)).toHaveCount(0);
      release();
      await expect(productCards(chat)).toHaveCount(2);
      await expect(chat.getByTestId('asl-product-grid-skeleton')).toHaveCount(0);
    } else {
      // The single-column chat shows its "thinking" dots instead of a skeleton.
      await expect(chat.getByTestId('asl-product-grid-skeleton')).toHaveCount(0);
      await expect(chat.getByText('Assistant is thinking').first()).toBeAttached();
      release();
      await expect(productCards(chat)).toHaveCount(2);
    }
  });

  test('TC-AA-155 the side drawer ignores layout "splitlayout" and keeps the products in the chat', async ({ page, api, loadWidget }) => {
    replyWithProducts(api, [TRAIL, BOOT]);
    await loadWidget({ attrs: { 'data-entry': 'basic' }, config: customizations({ chatbot: { layout: 'splitlayout' } }) });

    const chat = await startChat(page, 'basic');

    await expect(productCards(chat.getByRole('log'))).toHaveCount(2);
    await expect(chat.getByTestId('asl-split-layout')).toHaveCount(0);
  });
});
