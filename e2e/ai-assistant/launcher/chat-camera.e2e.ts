import path from 'node:path';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import {
  aiButton, launcherConfig,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });

// The launcher entry (data-entry="launcher") and the embedded entry (data-entry="embedded"). Texts are the widget's English defaults
// (src/official-widgets/ai-assistant/default-config.ts, src/official-widgets/ai-search-launcher/default-config.ts).

const JACKET = path.join(__dirname, '../fixtures/assets/jacket.png');
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / chat camera (chatCameraEnabled)', () => {
  test('TC-AA-317 the chat input has an "Add image" button by default that offers camera and upload', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER });
    await aiButton(page).click();

    await chatWindow(page).getByRole('button', { name: 'Add image' }).click();

    await expect(chatWindow(page).getByRole('button', { name: 'Open camera' })).toBeVisible();
    await expect(chatWindow(page).getByText('Upload an image to search')).toBeVisible();
  });

  test('TC-AA-318 chatCameraEnabled false removes the camera button from the chat input but not the upload', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Upload still works.' });
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ chatCameraEnabled: false }) });
    await aiButton(page).click();
    await expect(chatWindow(page)).toBeVisible();

    await expect(chatWindow(page).getByRole('button', { name: 'Add image' })).toHaveCount(0);
    await chatWindow(page).locator('input[type="file"]').setInputFiles(JACKET);

    await expect(bubble(page, 'Upload still works.')).toBeVisible();
    const [chatRequest] = api.requestsTo(/\/chat\/shopping-assistant/);
    expect(chatRequest?.postDataBuffer()?.toString('latin1')).toContain('name="image"');
  });
});
