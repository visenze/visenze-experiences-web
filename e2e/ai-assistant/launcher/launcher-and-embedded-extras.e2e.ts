import path from 'node:path';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / launcher and embedded extras', () => {
  test('TC-AA-46 See Results on the embedded overview opens the full-screen chat', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Red running shoes are great for tempo runs.' });
    await loadWidget({ attrs: { 'data-entry': 'embedded', 'data-query': 'red running shoes' } });

    await page.getByRole('button', { name: 'See Results' }).click();

    await expect(chatWindow(page)).toBeVisible();
  });

  test('TC-AA-47 Search by image lets the shopper pick a picture and sends it', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Here are similar jackets.' });
    await loadWidget({ attrs: { 'data-entry': 'launcher' } });

    await page.getByRole('button', { name: 'Search by image' }).click();
    await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, '../fixtures/assets/jacket.png'));

    await expect(bubble(page, 'Here are similar jackets.')).toBeVisible();
    const [chatRequest] = api.requestsTo(/\/chat\/shopping-assistant/);
    expect(chatRequest?.postDataBuffer()?.toString('latin1')).toContain('name="image"');
  });
});
