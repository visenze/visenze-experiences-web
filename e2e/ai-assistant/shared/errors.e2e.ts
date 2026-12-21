import { expect, test } from '../../fixtures/test';
import { bubble, openChat, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / errors', () => {
  // The widget logs these on purpose when the backend fails; anything else still fails the test.
  test.use({ allowedErrors: /Failed to load resource|Chat reply failed/ });

  test('TC-AA-09 a server error shows a "temporary error" message and the chat stays usable', async ({ page, api, loadWidget }) => {
    api.setChatReply({ status: 500 });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'hello');

    await expect(bubble(page, 'The system encountered a temporary error.')).toBeVisible();
    api.setChatReply({ text: 'Back again.' });
    await sendInChat(page, 'hello again');
    await expect(bubble(page, 'Back again.')).toBeVisible();
  });

  test('TC-AA-11 a rejected message (400) shows the "invalid message" text', async ({ page, api, loadWidget }) => {
    api.setChatReply({ status: 400 });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'something the backend rejects');

    await expect(bubble(page, 'It appears that an invalid message has been sent.')).toBeVisible();
  });

  test('TC-AA-12 a reply that fails half-way is replaced by the error message', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'This answer will be cut off before it ends.', failMidStream: true });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'hello');

    await expect(bubble(page, 'The system encountered a temporary error.')).toBeVisible();
    await expect(bubble(page, 'This answer will')).toHaveCount(0);
  });
});
