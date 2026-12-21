import { expect, test } from '../../fixtures/test';
import {
  aiButton, imageButton, launcherConfig, micButton,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / entry buttons', () => {
  test('TC-AA-300 shows the search-by-image, voice and AI Mode buttons by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER });

    await expect(imageButton(page)).toBeVisible();
    await expect(micButton(page)).toBeVisible();
    await expect(aiButton(page)).toBeVisible();
    await expect(aiButton(page)).toHaveText('AI Mode');
  });

  test('TC-AA-301 hides the search-by-image button when cameraEntryEnabled is false', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ cameraEntryEnabled: false }) });

    await expect(aiButton(page)).toBeVisible();
    await expect(imageButton(page)).toHaveCount(0);
    await expect(micButton(page)).toBeVisible();
  });

  test('TC-AA-302 hides the search-by-voice button when micEntryEnabled is false', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ micEntryEnabled: false }) });

    await expect(aiButton(page)).toBeVisible();
    await expect(micButton(page)).toHaveCount(0);
    await expect(imageButton(page)).toBeVisible();
  });

  test('TC-AA-303 hides the AI Mode button when askAiEntryEnabled is false', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ askAiEntryEnabled: false }) });

    await expect(imageButton(page)).toBeVisible();
    await expect(micButton(page)).toBeVisible();
    await expect(aiButton(page)).toHaveCount(0);
  });


  test('TC-AA-304 shows no button at all when all three entries are disabled', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: LAUNCHER,
      config: launcherConfig({ cameraEntryEnabled: false, micEntryEnabled: false, askAiEntryEnabled: false }),
    });

    await page.waitForTimeout(500);
    await expect(page.getByRole('button')).toHaveCount(0);
  });
});
