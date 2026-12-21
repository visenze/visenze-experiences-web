import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import {
  imageButton,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / image entry gallery (imageUpload)', () => {
  test('TC-AA-323 shows the trending-look gallery with the five default images', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER });

    await imageButton(page).click();

    await expect(chatWindow(page).getByText('Or tap a trending look')).toBeVisible();
    await expect(chatWindow(page).getByTestId('asl-gallery-grid').locator('img')).toHaveCount(5);
    await expect(chatWindow(page).getByRole('button', { name: 'Trending look 1' })).toBeVisible();
  });

  test('TC-AA-324 tapping a gallery image searches with its url', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Similar to the street shot.' });
    await loadWidget({ attrs: LAUNCHER });
    await imageButton(page).click();

    await chatWindow(page).getByTestId('wigmix-gallery-image-1').click();

    await expect(bubble(page, 'Similar to the street shot.')).toBeVisible();
    const [chatRequest] = api.requestsTo(/\/chat\/shopping-assistant/);
    const sent = `${chatRequest?.url()} ${chatRequest?.postData() ?? ''}`;
    expect(decodeURIComponent(sent)).toContain('https://cdn.visenze.com/sample/street_shot.jpg');
  });

  test('TC-AA-325 imageUpload.images sets which pictures the gallery shows, with their labels', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: LAUNCHER,
      config: {
        customizations: {
          imageUpload: { images: [{ url: 'https://cdn.visenze.com/e2e/one.jpg', label: 'Denim' }, { url: 'https://cdn.visenze.com/e2e/two.jpg', label: 'Boots' }] },
        },
      },
    });

    await imageButton(page).click();

    await expect(chatWindow(page).getByTestId('asl-gallery-grid').locator('img')).toHaveCount(2);
    await expect(chatWindow(page).getByRole('button', { name: 'Denim' })).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: 'Boots' })).toBeVisible();
  });

  test('TC-AA-326 an empty imageUpload.images list hides the gallery', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: { customizations: { imageUpload: { images: [] } } } });

    await imageButton(page).click();

    await expect(chatWindow(page).getByText('Drag an image or click to browse')).toBeVisible();
    await expect(chatWindow(page).getByText('Or tap a trending look')).toHaveCount(0);
    await expect(chatWindow(page).getByTestId('asl-gallery-grid')).toHaveCount(0);
  });

  test('TC-AA-327 galleryColumns 3 lays every picture out in three columns instead of a hero and a 2x2 grid', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: { customizations: { imageUpload: { galleryColumns: 3 } } } });

    await imageButton(page).click();

    const grid = chatWindow(page).getByTestId('asl-gallery-grid');
    await expect(grid).toBeVisible();
    expect(await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(3);
  });

  test('TC-AA-328 imageUpload.icon.url replaces the upload icon of the drop zone', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: { customizations: { imageUpload: { icon: { url: 'https://cdn.visenze.com/e2e/upload-icon.svg' } } } } });

    await imageButton(page).click();

    await expect(chatWindow(page).getByTestId('asl-image-dropzone').locator('[style*="upload-icon.svg"], img[src*="upload-icon.svg"]').first()).toBeAttached();
  });
});
