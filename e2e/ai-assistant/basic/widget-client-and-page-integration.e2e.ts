
import { expect, test } from '../../fixtures/test';
import { callClient, exposeClient, openFrom, trigger } from '../drawer-helpers';
import { bubble, chatWindow } from '../helpers';
import { lastChatParams } from '../../fixtures/api-mocks';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };

test.describe('ai-assistant / drawer / widget client and page integration', () => {
  test('TC-AA-244 closeWidget() closes an open drawer and openWidget() shows it again', async ({ page, loadWidget }) => {
    await exposeClient(page);
    await loadWidget({ attrs: BASIC });
    await openFrom(page);

    await callClient(page, 'closeWidget');
    await expect(chatWindow(page)).toHaveCount(0);
    await callClient(page, 'openWidget', ['1']);

    await expect(chatWindow(page)).toBeVisible();
  });

  test('TC-AA-245 hideWidget() removes the trigger buttons from the page and rerender() brings them back', async ({ page, loadWidget }) => {
    await exposeClient(page);
    await loadWidget({ attrs: BASIC });
    await expect(trigger(page)).toBeVisible();

    await callClient(page, 'hideWidget');
    await expect(trigger(page)).toHaveCount(0);
    await callClient(page, 'rerender');

    await expect(trigger(page)).toBeVisible();
  });

  test('TC-AA-246 openWithMessage() opens the drawer with an assistant message and clickable next steps', async ({ page, api, loadWidget }) => {
    await exposeClient(page);
    api.setChatReply({ text: 'Sizing help here.' });
    await loadWidget({ attrs: BASIC });

    await callClient(page, 'openWithMessage', ['Welcome back! Need a hand?', ['Help with sizing']]);

    await expect(chatWindow(page)).toBeVisible();
    await expect(bubble(page, 'Welcome back! Need a hand?')).toBeVisible();
    await chatWindow(page).getByRole('button', { name: 'Help with sizing' }).click();
    await expect(bubble(page, 'Sizing help here.')).toBeVisible();
  });

  test('TC-AA-247 sendChatMessage() sends the message as the shopper and shows the answer', async ({ page, api, loadWidget }) => {
    await exposeClient(page);
    api.setChatReply({ text: 'Sent from the page.' });
    await loadWidget({ attrs: BASIC });

    await callClient(page, 'sendChatMessage', ['sent by host page']);

    await expect(chatWindow(page)).toBeVisible();
    await expect(bubble(page, 'sent by host page')).toBeVisible();
    await expect(bubble(page, 'Sent from the page.')).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('sent by host page');
  });

  test('TC-AA-248 displaySettings.cssSelector decides which page elements get the widget', async ({ page, loadWidget }) => {
    await loadWidget({
      elements: [{ 'data-entry': 'basic', 'data-slot': 'yes' }, { 'data-entry': 'basic', 'data-slot': 'no' }],
      config: { displaySettings: { cssSelector: '.e2e-widget[data-slot="yes"]' } },
    });

    await expect(trigger(page)).toHaveCount(1);
    await expect(page.locator('.e2e-widget[data-slot="no"]').locator('xpath=*')).toHaveCount(0);
    await expect(page.locator('.e2e-widget[data-slot="yes"]').locator('xpath=*')).not.toHaveCount(0);
  });

  test('TC-AA-249 ?visenzeSkipPlacements=<placementId> keeps the widget off the page', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC });
    await expect(trigger(page)).toBeVisible();

    await page.goto('https://shop.test/?visenzeSkipPlacements=1,7,10925');

    await expect(page.locator('.e2e-widget').locator('xpath=*')).toHaveCount(0);
    await expect(trigger(page)).toHaveCount(0);
  });
});
