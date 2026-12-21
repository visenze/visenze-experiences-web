import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble, bubbles, chatWindow, openChat, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / basic entry', () => {
  test('TC-AA-01 shows a trigger button that opens the chat', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await page.getByRole('button', { name: 'Style Assistant' }).click();

    await expect(chatWindow(page)).toBeVisible();
  });

  test('TC-AA-02 sends a message and shows the assistant reply', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Try a lightweight trail shoe.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'shoes for hiking');

    await expect(bubble(page, 'Try a lightweight trail shoe.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('shoes for hiking');
  });

  test('TC-AA-03 shows products the assistant recommends', async ({ page, api, loadWidget }) => {
    api.setChatReply({
      text: 'These two fit. [[pid-1]] [[pid-2]]',
      products: [{ id: 'pid-1', title: 'Trail Runner' }, { id: 'pid-2', title: 'Hiking Boot' }],
    });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'shoes');

    await expect(chatWindow(page).getByText('Trail Runner')).toBeVisible();
    await expect(chatWindow(page).getByText('Hiking Boot')).toBeVisible();
  });

  test('TC-AA-10 shows each reply exactly once', async ({ page, api, loadWidget }) => {
    // FAILS TODAY: a real widget bug, deliberately left failing (this branch only adds Playwright, so the widget is not changed).
    // A reply whose stream ends right after its last word stays on screen twice: the committed message plus the leftover
    // streaming bubble. Cause: src/common/components/chat/use-chat.ts attaches the voice bridge in a passive useEffect, so it is
    // detached (NULL_VOICE_BRIDGE) when the deferred commit calls resetReplyState(); attaching it in a useLayoutEffect fixes it.
    // This test goes green once the widget is fixed.
    api.setChatReply({ text: 'Only once, please.' });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'hello');

    await expect(bubble(page, 'Only once, please.')).toBeVisible();
    await page.waitForTimeout(1000); // the duplicate appears after the reply settles
    await expect(bubbles(page, 'Only once, please.')).toHaveCount(1);
  });
});
