import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { bubble, chatWindow } from '../helpers';
import { panel, promptBoxConfig } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };
const CHAT = /\/chat\/shopping-assistant/;

test.describe('ai-assistant / prompt box / suggested questions', () => {
  const QUESTIONS = ['Does it run small?', 'Is it waterproof?', 'What colours exist?'];

  test('TC-AA-272 shows every configured suggested question as a chip', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ suggestedQuestions: QUESTIONS }) });

    const chips = panel(page).getByRole('group').getByRole('button');
    await expect(chips).toHaveText(QUESTIONS);
  });

  test('TC-AA-273 shows at most five chips by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ suggestedQuestions: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'] }) });

    await expect(panel(page).getByRole('group').getByRole('button')).toHaveText(['q1', 'q2', 'q3', 'q4', 'q5']);
  });

  test('TC-AA-274 limits the chips to maxSuggestedQuestions, taken from the start of the list', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ suggestedQuestions: QUESTIONS, maxSuggestedQuestions: 2 }) });

    await expect(panel(page).getByRole('group').getByRole('button')).toHaveText([QUESTIONS[0]!, QUESTIONS[1]!]);
  });

  test('TC-AA-275 shows no chips when maxSuggestedQuestions is 0', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ suggestedQuestions: QUESTIONS, maxSuggestedQuestions: 0 }) });

    await expect(panel(page)).toBeVisible();
    await expect(panel(page).getByRole('group')).toHaveCount(0);
  });

  test('TC-AA-276 clicking a chip sends the question as the message and opens the chat with the question and reply', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'It runs true to size.' });
    await loadWidget({ attrs: { ...PB, 'data-pid': 'pid-9' }, config: promptBoxConfig({ suggestedQuestions: QUESTIONS }) });

    await panel(page).getByRole('button', { name: 'Does it run small?' }).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(bubble(page, 'It runs true to size.')).toBeVisible();
    await expect(chatWindow(page).getByText('Does it run small?').first()).toBeVisible();
    expect(api.requestsTo(CHAT)).toHaveLength(1);
    expect(lastChatParams(api)?.get('q')).toBe('Does it run small?');
    expect(lastChatParams(api)?.get('pid')).toBe('pid-9');
  });
});
