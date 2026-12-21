import path from 'node:path';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import {
  imageButton, launcherConfig, PRODUCTS,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });

// The launcher entry (data-entry="launcher") and the embedded entry (data-entry="embedded"). Texts are the widget's English defaults
// (src/official-widgets/ai-assistant/default-config.ts, src/official-widgets/ai-search-launcher/default-config.ts).

const JACKET = path.join(__dirname, '../fixtures/assets/jacket.png');
const DEFAULT_IMAGE_GREETING = 'Show me a photo and I\'ll find similar products for you.';
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / image entry screen', () => {
  test('TC-AA-319 Search by image opens the image screen with the default prompt, browse and camera buttons', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER });

    await imageButton(page).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(chatWindow(page).getByText(DEFAULT_IMAGE_GREETING)).toBeVisible();
    await expect(chatWindow(page).getByText('Drag an image or click to browse')).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: 'Browse photos' })).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: 'Take photo' })).toHaveText('Use camera');
  });

  test('TC-AA-320 greetings.image replaces the prompt shown on the image screen', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ greetings: { image: 'Drop a photo of your outfit.' } }) });

    await imageButton(page).click();

    await expect(chatWindow(page).getByText('Drop a photo of your outfit.')).toBeVisible();
    await expect(chatWindow(page).getByText(DEFAULT_IMAGE_GREETING)).toHaveCount(0);
  });


  test('TC-AA-321 picking a file sends the image and replaces the image screen with the chat', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Nice jacket, here are similar ones. [[pid-1]] [[pid-2]]', products: PRODUCTS });
    await loadWidget({ attrs: LAUNCHER });
    await imageButton(page).click();

    await page.locator('input[type="file"]').setInputFiles(JACKET);

    await expect(bubble(page, 'Nice jacket, here are similar ones.')).toBeVisible();
    await expect(chatWindow(page).getByText('Drag an image or click to browse')).toHaveCount(0);
    await expect(chatWindow(page).getByRole('img', { name: 'Uploaded image' })).toBeVisible();
    await expect(chatWindow(page).getByText('Trail Runner')).toBeVisible();
    const [chatRequest] = api.requestsTo(/\/chat\/shopping-assistant/);
    expect(chatRequest?.postDataBuffer()?.toString('latin1')).toContain('name="image"');
  });



  test('TC-AA-322 Use camera opens the camera view that can be closed again', async ({ page, loadWidget }) => {
    // Headless browsers have no camera, so the widget reports it (as a message, and maybe a console error).
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = (): Promise<MediaStream> => Promise.reject(new DOMException('no camera', 'NotFoundError'));
    });
    await loadWidget({ attrs: LAUNCHER });
    await imageButton(page).click();

    await chatWindow(page).getByRole('button', { name: 'Take photo' }).click();

    await expect(chatWindow(page).getByRole('button', { name: 'Close camera' })).toBeVisible();
    await expect(chatWindow(page).getByText('Drag an image or click to browse')).toHaveCount(0);
    await chatWindow(page).getByRole('button', { name: 'Close camera' }).click();
    await expect(chatWindow(page).getByText('Drag an image or click to browse')).toBeVisible();
  });
});
