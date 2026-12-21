import { expect, test } from '../../fixtures/test';
import { chatWindow } from '../helpers';
import {
  aiButton, askInChat, isMobileViewport, PRODUCTS,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / split layout (chatbot.layout)', () => {
  const reply = { text: 'These two fit. [[pid-1]] [[pid-2]]', products: PRODUCTS };

  test('TC-AA-334 the default chatlayout shows the products inside the chat, with no products pane', async ({ page, api, loadWidget }) => {
    api.setChatReply(reply);
    await loadWidget({ attrs: LAUNCHER });
    await aiButton(page).click();

    await askInChat(page, 'shoes', 'These two fit.');

    await expect(chatWindow(page).getByText('Trail Runner')).toBeVisible();
    await expect(chatWindow(page).getByTestId('asl-split-layout')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Search refinement steps' })).toHaveCount(0);
  });

  test('TC-AA-335 splitlayout moves the products to a pane beside the chat (not on phones)', async ({ page, api, loadWidget }) => {
    api.setChatReply(reply);
    await loadWidget({ attrs: LAUNCHER, config: { customizations: { chatbot: { layout: 'splitlayout' } } } });
    await aiButton(page).click();

    await askInChat(page, 'shoes', 'These two fit.');

    await expect(chatWindow(page).getByText('Trail Runner')).toBeVisible();
    await expect(chatWindow(page).getByText('Hiking Boot')).toBeVisible();
    if (isMobileViewport(page)) {
      // Below 768px wide the split never engages: the single-column chat shows the products.
      await expect(chatWindow(page).getByTestId('asl-split-layout')).toHaveCount(0);
    } else {
      await expect(chatWindow(page).getByTestId('asl-split-layout')).toBeVisible();
      await expect(chatWindow(page).getByTestId('asl-split-chat-pane')).toBeVisible();
      // The chat pane only gets a hint; the products themselves are in the pane.
      await expect(chatWindow(page).getByText('2 results shown')).toBeVisible();
    }
  });

  test('TC-AA-336 splitLayout.paneWidth sets the width of the chat pane', async ({ page, api, loadWidget }) => {
    api.setChatReply(reply);
    await loadWidget({ attrs: LAUNCHER, config: { customizations: { chatbot: { layout: 'splitlayout', splitLayout: { paneWidth: 360 } } } } });
    await aiButton(page).click();

    await askInChat(page, 'shoes', 'These two fit.');

    if (isMobileViewport(page)) {
      await expect(chatWindow(page).getByTestId('asl-split-chat-pane')).toHaveCount(0);
      return;
    }
    const box = await chatWindow(page).getByTestId('asl-split-chat-pane').boundingBox();
    expect(Math.round(box?.width ?? 0)).toBe(360);
  });
});
