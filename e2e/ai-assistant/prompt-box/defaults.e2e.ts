import { expect, test } from '../../fixtures/test';
import { chatWindow } from '../helpers';
import { boxInput, boxSend, panel } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };

test.describe('ai-assistant / prompt box / defaults', () => {
  test('TC-AA-250 shows the default title, placeholder and send button, and no chat yet', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB });

    await expect(page.getByRole('heading', { name: 'Ask AI about this product' })).toBeVisible();
    await expect(boxInput(page)).toHaveAttribute('placeholder', 'Ask a question');
    await expect(boxSend(page)).toBeVisible();
    await expect(chatWindow(page)).toHaveCount(0);
  });

  test('TC-AA-251 shows no message line, no chips and no Find Similar button by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-1' } });

    await expect(panel(page)).toBeVisible();
    await expect(page.getByTestId('prompt-box-message')).toHaveCount(0);
    await expect(panel(page).getByRole('group')).toHaveCount(0);
    await expect(panel(page).getByRole('button', { name: 'Find Similar' })).toHaveCount(0);
  });
});
