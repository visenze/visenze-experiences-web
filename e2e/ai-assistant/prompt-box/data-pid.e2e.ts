import type { Page } from '@playwright/test';
import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { chatWindow } from '../helpers';
import { boxInput, boxSend, panel, promptBoxConfig } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };
const CHAT = /\/chat\/shopping-assistant/;

test.describe('ai-assistant / prompt box / data-pid', () => {
  const sendWithPid = async (page: Page, api: Parameters<typeof lastChatParams>[0], loadWidget: (o: object) => Promise<void>, pid: string | undefined): Promise<URLSearchParams | undefined> => {
    await loadWidget({ attrs: pid === undefined ? PB : { ...PB, 'data-pid': pid } });
    await boxInput(page).fill('hello');
    await boxSend(page).click();
    await expect(chatWindow(page)).toBeVisible();
    await expect.poll(() => api.requestsTo(CHAT).length).toBe(1);
    return lastChatParams(api);
  };

  test('TC-AA-284 sends the pid given in data-pid with the question', async ({ page, api, loadWidget }) => {
    const params = await sendWithPid(page, api, loadWidget, 'SKU-123');
    expect(params?.get('pid')).toBe('SKU-123');
  });

  test('TC-AA-285 trims spaces around the pid', async ({ page, api, loadWidget }) => {
    const params = await sendWithPid(page, api, loadWidget, '  SKU-123  ');
    expect(params?.get('pid')).toBe('SKU-123');
  });

  test('TC-AA-286 sends no pid when data-pid is missing', async ({ page, api, loadWidget }) => {
    const params = await sendWithPid(page, api, loadWidget, undefined);
    expect(params?.get('q')).toBe('hello');
    expect(params?.has('pid')).toBe(false);
  });

  test('TC-AA-287 treats blank and leftover template values such as undefined, null and {{ product.id }} as no product', async ({ page, loadWidget }) => {
    // Find Similar is only offered with a product id, so it shows which values the widget accepts as a pid.
    await loadWidget({ attrs: { ...PB, 'data-pid': 'SKU-1' }, config: promptBoxConfig({ findSimilar: { enabled: true } }) });
    const findSimilar = panel(page).getByRole('button', { name: 'Find Similar' });
    await expect(findSimilar).toBeVisible();

    const values = ['', '   ', 'undefined', 'null', 'NaN', '{{ product.id }}', '{% product.id %}', '${productId}', '<product-id>', '[[pid]]', '%PRODUCT_ID%'];
    for (const value of values) {
      // the widget watches data-pid, so the host page can change it at any time
      await page.evaluate((v) => document.querySelector('.e2e-widget')?.setAttribute('data-pid', v), value);
      await expect(findSimilar, `data-pid="${value}"`).toHaveCount(0);
      await page.evaluate(() => document.querySelector('.e2e-widget')?.setAttribute('data-pid', 'SKU-2'));
      await expect(findSimilar).toBeVisible();
    }
  });
});
