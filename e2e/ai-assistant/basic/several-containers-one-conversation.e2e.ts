
import { expect, test } from '../../fixtures/test';
import { openFrom } from '../drawer-helpers';
import { bubble, chatWindow, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / drawer / several containers, one conversation', () => {
  test('TC-AA-235 two trigger buttons open the same drawer and share one conversation', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Shared answer.' });
    await loadWidget({ elements: [{ 'data-entry': 'basic', id: 'first' }, { 'data-entry': 'basic', id: 'second' }] });
    await expect(page.getByRole('button', { name: 'Style Assistant' })).toHaveCount(2);

    await page.getByRole('button', { name: 'Style Assistant' }).first().click();
    await expect(chatWindow(page)).toBeVisible();
    await sendInChat(page, 'from the first button');
    await expect(bubble(page, 'Shared answer.')).toBeVisible();
    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
    await expect(chatWindow(page)).toHaveCount(0);

    await page.getByRole('button', { name: 'Style Assistant' }).last().click();

    await expect(chatWindow(page)).toHaveCount(1);
    await expect(bubble(page, 'Shared answer.')).toBeVisible();
    await expect(bubble(page, 'from the first button')).toBeVisible();
  });

  test('TC-AA-236 a prompt-box question continues in the same drawer a basic button opens', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Prompt box answer.' });
    await loadWidget({ elements: [{ 'data-entry': 'basic' }, { 'data-entry': 'prompt-box' }] });

    await page.getByRole('textbox', { name: 'Type your question' }).fill('asked in the box');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(bubble(page, 'Prompt box answer.')).toBeVisible();
    await chatWindow(page).getByRole('button', { name: 'Close chat' }).click();
    await expect(chatWindow(page)).toHaveCount(0);

    await openFrom(page);

    await expect(bubble(page, 'asked in the box')).toBeVisible();
    await expect(bubble(page, 'Prompt box answer.')).toBeVisible();
  });
});
