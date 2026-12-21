import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import { boxInput, boxSend } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };
const CHAT = /\/chat\/shopping-assistant/;

test.describe('ai-assistant / prompt box / sending', () => {
  test('TC-AA-288 sends with the Enter key and shows the reply in the chat', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Enter works.' });
    await loadWidget({ attrs: PB });

    await boxInput(page).fill('via enter');
    await boxInput(page).press('Enter');

    await expect(chatWindow(page)).toBeVisible();
    await expect(bubble(page, 'Enter works.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('via enter');
  });

  test('TC-AA-289 keeps the send button disabled and sends nothing for an empty or blank message', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: PB });

    await expect(boxSend(page)).toBeDisabled();
    await boxInput(page).press('Enter');
    await boxInput(page).fill('   ');
    await expect(boxSend(page)).toBeDisabled();
    await boxInput(page).press('Enter');

    await page.waitForTimeout(500);
    expect(api.requestsTo(CHAT)).toHaveLength(0);
    await expect(chatWindow(page)).toHaveCount(0);
  });
});
