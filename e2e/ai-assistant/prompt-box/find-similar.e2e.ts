import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import { panel, promptBoxConfig } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };

test.describe('ai-assistant / prompt box / find similar', () => {
  test('TC-AA-277 shows the Find Similar button with the default label when enabled and a product id is given', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-1' }, config: promptBoxConfig({ findSimilar: { enabled: true } }) });

    await expect(panel(page).getByRole('button', { name: 'Find Similar' })).toBeVisible();
  });

  test('TC-AA-278 hides the Find Similar button when it is not enabled', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-1' }, config: promptBoxConfig({ findSimilar: { enabled: false } }) });

    await expect(panel(page)).toBeVisible();
    await expect(panel(page).getByRole('button', { name: 'Find Similar' })).toHaveCount(0);
  });

  test('TC-AA-279 hides the Find Similar button when there is no product id', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ findSimilar: { enabled: true } }) });

    await expect(panel(page)).toBeVisible();
    await expect(panel(page).getByRole('button', { name: 'Find Similar' })).toHaveCount(0);
  });

  test('TC-AA-280 shows the configured Find Similar label', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-1' }, config: promptBoxConfig({ findSimilar: { enabled: true, label: 'More like this' } }) });

    await expect(panel(page).getByRole('button', { name: 'More like this' })).toBeVisible();
    await expect(panel(page).getByRole('button', { name: 'Find Similar' })).toHaveCount(0);
  });

  test('TC-AA-281 falls back to the default label when the configured label is blank', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-1' }, config: promptBoxConfig({ findSimilar: { enabled: true, label: '  ' } }) });

    await expect(panel(page).getByRole('button', { name: 'Find Similar' })).toBeVisible();
  });

  test('TC-AA-282 Find Similar sends the default message with the product id and opens the chat', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Here are similar items.' });
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-77' }, config: promptBoxConfig({ findSimilar: { enabled: true } }) });

    await panel(page).getByRole('button', { name: 'Find Similar' }).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(bubble(page, 'Here are similar items.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('find similar products');
    expect(lastChatParams(api)?.get('pid')).toBe('pid-77');
  });

  test('TC-AA-283 Find Similar sends the configured message', async ({ page, api, loadWidget }) => {
    await loadWidget({
      attrs: { ...PB, 'data-pid': 'pid-77' },
      config: promptBoxConfig({ findSimilar: { enabled: true, message: 'show me lookalikes' } }),
    });

    await panel(page).getByRole('button', { name: 'Find Similar' }).click();

    await expect(chatWindow(page)).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('show me lookalikes');
    expect(lastChatParams(api)?.get('pid')).toBe('pid-77');
  });
});
