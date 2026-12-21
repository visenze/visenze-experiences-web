
import { a11yViolations } from '../../fixtures/a11y';
import { expect, test } from '../../fixtures/test';
import { chatWindow, openChat, sendInChat } from '../helpers';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / accessibility', () => {
  test('TC-AA-33 the open chat with a reply and products has no accessibility violations', { tag: '@a11y' }, async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Two picks. [[pid-1]] [[pid-2]] ((Cheaper options))', products: [{ id: 'pid-1', title: 'Trail Runner' }, { id: 'pid-2', title: 'Hiking Boot' }] });
    await loadWidget({ attrs: { 'data-entry': 'basic' } });

    await openChat(page);
    await sendInChat(page, 'shoes');
    await expect(chatWindow(page).getByText('Hiking Boot')).toBeVisible();

    expect(await a11yViolations(page)).toEqual([]);
  });
});
