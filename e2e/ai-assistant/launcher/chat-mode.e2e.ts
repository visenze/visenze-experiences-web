import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { chatWindow } from '../helpers';
import {
  aiButton, askInChat, closeFullScreen, launcherConfig,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const DEFAULT_AI_GREETING = 'Hi! How can I help you find what you\'re looking for today?';
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / launcher / chat mode (chatMode)', () => {
  test('TC-AA-332 chatMode drawer opens the side drawer instead of the full screen', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ chatMode: 'drawer' }) });

    await aiButton(page).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(chatWindow(page).getByRole('button', { name: 'Close chat' })).toBeVisible();
    await expect(closeFullScreen(page)).toHaveCount(0);
    await expect(chatWindow(page).getByText(DEFAULT_AI_GREETING).first()).toBeVisible();
  });



  test('TC-AA-333 chatMode drawer chat can send a message', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Answer in the drawer.' });
    await loadWidget({ attrs: LAUNCHER, config: launcherConfig({ chatMode: 'drawer' }) });
    await aiButton(page).click();

    await askInChat(page, 'hello drawer', 'Answer in the drawer.');

    expect(lastChatParams(api)?.get('q')).toBe('hello drawer');
  });
});
