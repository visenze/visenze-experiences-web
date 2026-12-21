import { expect, test } from '../../fixtures/test';
import { panel, promptBoxConfig } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };

test.describe('ai-assistant / prompt box / title and message', () => {
  test('TC-AA-252 shows the configured title instead of the default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: 'Ask Fitzy' }) });

    await expect(page.getByRole('heading', { name: 'Ask Fitzy' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ask AI about this product' })).toHaveCount(0);
    await expect(panel(page, 'Ask Fitzy')).toBeVisible();
  });

  test('TC-AA-253 falls back to the default title when the configured title is blank', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ title: '   ' }) });

    await expect(page.getByRole('heading', { name: 'Ask AI about this product' })).toBeVisible();
  });

  test('TC-AA-254 shows the configured message under the title', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ message: 'Need a hand?' }) });

    await expect(page.getByTestId('prompt-box-message')).toHaveText('Need a hand?');
    const heading = await page.getByRole('heading', { name: 'Ask AI about this product' }).boundingBox();
    const line = await page.getByTestId('prompt-box-message').boundingBox();
    expect(line!.y).toBeGreaterThan(heading!.y);
  });

  test('TC-AA-255 hides the message line when the message is blank', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ message: '   ' }) });

    await expect(panel(page)).toBeVisible();
    await expect(page.getByTestId('prompt-box-message')).toHaveCount(0);
  });
});
