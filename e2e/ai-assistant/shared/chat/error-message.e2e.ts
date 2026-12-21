import { expect, REAL_API, test } from '../../../fixtures/test';
import {
  cssOf, ENTRY_ATTRS, waitForReplySettled,
} from '../../chat-helpers';
import { bubble, bubbles, openChat, sendInChat } from '../../helpers';

test.use({ widget: 'ai-assistant' });

/** Config helper: only `customizations` change. */
const customizations = (value: Record<string, unknown>): { customizations: Record<string, unknown> } => ({ customizations: value });

test.describe('ai-assistant / chat / error message', () => {
  // The widget logs these on purpose when the backend fails; anything else still fails the test.
  test.use({ allowedErrors: /Failed to load resource|Chat reply failed|Failed to fetch|ERR_FAILED|TypeError/ });

  const TEMPORARY_ERROR = 'The system encountered a temporary error.';
  const NETWORK_ERROR = 'We couldn\'t connect right now.';

  test('TC-AA-188 chatbot.errorMessage.enabled false shows nothing when a reply fails, and the chat stays usable', async ({ page, api, loadWidget }) => {
    api.setChatReply({ status: 500 });
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { errorMessage: { enabled: false } } }) });

    await openChat(page);
    await sendInChat(page, 'hello');
    await waitForReplySettled(page, api, 1);

    await expect(bubbles(page, TEMPORARY_ERROR)).toHaveCount(0);
    await expect(bubbles(page, 'hello')).not.toHaveCount(0);
    api.setChatReply({ text: 'All good now.' });
    await sendInChat(page, 'again');
    await expect(bubble(page, 'All good now.')).toBeVisible();
  });

  test('TC-AA-189 chatbot.errorMessage.showOnNetworkError false hides the connection error but not a server error', async ({ page, api, loadWidget }) => {
    test.skip(REAL_API, 'Fakes a lost connection, which needs the mocked backend.');
    await loadWidget({ attrs: ENTRY_ATTRS.basic, config: customizations({ chatbot: { errorMessage: { showOnNetworkError: false } } }) });
    let offline = true;
    await page.route(/\/chat\/shopping-assistant/, (route) => (offline ? route.abort('connectionfailed') : route.fallback()));

    await openChat(page);
    await sendInChat(page, 'hello');
    await expect.poll(() => api.requestsTo(/\/chat\/shopping-assistant/).length + (offline ? 1 : 0)).toBeGreaterThan(0);
    await page.waitForTimeout(1000);
    await expect(bubbles(page, NETWORK_ERROR)).toHaveCount(0);

    // A server-reported error is still shown.
    offline = false;
    api.setChatReply({ status: 500 });
    await sendInChat(page, 'hello again');
    await expect(bubble(page, TEMPORARY_ERROR)).toBeVisible();
  });

  test('TC-AA-190 by default a lost connection shows the "couldn\'t connect" message', async ({ page, loadWidget }) => {
    test.skip(REAL_API, 'Fakes a lost connection, which needs the mocked backend.');
    await loadWidget({ attrs: ENTRY_ATTRS.basic });
    await page.route(/\/chat\/shopping-assistant/, (route) => route.abort('connectionfailed'));

    await openChat(page);
    await sendInChat(page, 'hello');

    await expect(bubble(page, NETWORK_ERROR)).toBeVisible();
  });

  test('TC-AA-191 chatbot.errorMessage colors and border style the error bubble', async ({ page, api, loadWidget }) => {
    api.setChatReply({ status: 500 });
    await loadWidget({
      attrs: ENTRY_ATTRS.basic,
      config: customizations({
        chatbot: { errorMessage: { fontColor: '#ff0000', backgroundColor: '#00ff00', border: { width: 3, color: '#0000ff', colorDark: '#0000ff' } } },
      }),
    });

    await openChat(page);
    await sendInChat(page, 'hello');

    const error = bubble(page, TEMPORARY_ERROR);
    await expect(error).toBeVisible();
    expect(await cssOf(error, 'color')).toBe('rgb(255, 0, 0)');
    expect(await cssOf(error, 'background-color')).toBe('rgb(0, 255, 0)');
    expect(await cssOf(error, 'border-top-width')).toBe('3px');
    expect(await cssOf(error, 'border-top-color')).toBe('rgb(0, 0, 255)');
  });
});
