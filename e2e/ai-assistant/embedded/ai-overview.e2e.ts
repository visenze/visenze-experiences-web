import { lastChatParams } from '../../fixtures/api-mocks';
import { expect, test } from '../../fixtures/test';
import { chatWindow } from '../helpers';
import {
  askInChat, closeFullScreen, holdChatReplies, PRODUCTS,
} from '../launcher-helpers';

test.use({ widget: 'ai-assistant' });
const LAUNCHER = { 'data-entry': 'launcher' };

test.describe('ai-assistant / embedded / AI overview', () => {
  const EMBEDDED = { 'data-entry': 'embedded', 'data-query': 'red running shoes' };

  test('TC-AA-342 shows the "AI Overview" label and "Thinking..." until the reply arrives, then the answer and See Results', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Red running shoes are great for tempo runs.' });
    const release = await holdChatReplies(page);
    await loadWidget({ attrs: EMBEDDED });

    await expect(page.getByText('AI Overview')).toBeVisible();
    await expect(page.getByText('Thinking...')).toBeVisible();
    await expect(page.getByRole('button', { name: 'See Results' })).toHaveCount(0);
    release();

    await expect(page.getByText('Red running shoes are great for tempo runs.').first()).toBeVisible();
    await expect(page.getByText('Thinking...')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('red running shoes');
  });

  test('TC-AA-343 See Results opens its own full-screen chat with the products and no "Start new chat"; closing returns to the overview', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Try these. [[pid-1]] [[pid-2]]', products: PRODUCTS });
    await loadWidget({ attrs: EMBEDDED });
    await page.getByRole('button', { name: 'See Results' }).click();

    await expect(chatWindow(page)).toBeVisible();
    await expect(chatWindow(page).getByText('Trail Runner')).toBeVisible();
    await expect(chatWindow(page).getByText('Hiking Boot')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start new chat' })).toHaveCount(0);
    await closeFullScreen(page).click();

    await expect(chatWindow(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'See Results' })).toBeFocused();
  });

  test('TC-AA-344 shows "No search query provided." and sends nothing when data-query is missing', async ({ page, api, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'embedded' } });

    await expect(page.getByText('No search query provided.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'See Results' })).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(api.requestsTo(/\/chat\/shopping-assistant/)).toHaveLength(0);
  });

  test('TC-AA-345 treats a blank or unfilled-template data-query as missing', async ({ page, api, loadWidget }) => {
    await loadWidget({ elements: [{ 'data-entry': 'embedded', 'data-query': '   ' }, { 'data-entry': 'embedded', 'data-query': '{{ search.query }}' }] });

    await expect(page.getByText('No search query provided.')).toHaveCount(2);
    await page.waitForTimeout(500);
    expect(api.requestsTo(/\/chat\/shopping-assistant/)).toHaveLength(0);
  });

  test('TC-AA-346 data-pid is sent with the query as the product context', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'About that product.' });
    await loadWidget({ attrs: { ...EMBEDDED, 'data-pid': 'pid-42' } });

    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();
    expect(lastChatParams(api)?.get('q')).toBe('red running shoes');
    expect(lastChatParams(api)?.get('pid')).toBe('pid-42');
  });

  test('TC-AA-347 follow-up questions in the full screen go to the same conversation and hide the first (automatic) question', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'First overview.' });
    await loadWidget({ attrs: EMBEDDED });
    await page.getByRole('button', { name: 'See Results' }).click();
    await expect(chatWindow(page)).toBeVisible();
    await expect(chatWindow(page).getByText('red running shoes')).toHaveCount(0);

    api.setChatReply({ text: 'Follow-up answer.' });
    await askInChat(page, 'in blue please', 'Follow-up answer.');

    expect(lastChatParams(api)?.get('q')).toBe('in blue please');
    const chatIds = api.requestsTo(/\/chat\/shopping-assistant/).map((r) => new URL(r.url()).searchParams.get('chat_id'));
    expect(new Set(chatIds).size).toBe(1);
  });

  test('TC-AA-348 the embedded conversation is separate from the shared one used by the other entries', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'Overview for the embedded query.' });
    await loadWidget({ elements: [EMBEDDED, { 'data-entry': 'basic' }, LAUNCHER] });
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();
    const embeddedChatId = new URL(api.requestsTo(/\/chat\/shopping-assistant/)[0]?.url() ?? 'https://x.test').searchParams.get('chat_id');

    api.setChatReply({ text: 'Answer in the shared chat.' });
    await page.getByRole('button', { name: 'Style Assistant' }).click();
    await askInChat(page, 'something else', 'Answer in the shared chat.');

    await expect(chatWindow(page).getByText('Overview for the embedded query.')).toHaveCount(0);
    expect(new URL(api.requestsTo(/\/chat\/shopping-assistant/).at(-1)?.url() ?? 'https://x.test').searchParams.get('chat_id')).not.toBe(embeddedChatId);
    // The shared message went to the shared chat only: the embedded overview is unchanged.
    expect(api.requestsTo(/\/chat\/shopping-assistant/).filter((r) => new URL(r.url()).searchParams.get('q') === 'red running shoes')).toHaveLength(1);
  });


  test('TC-AA-349 changing data-query on the page starts a fresh overview for the new query', async ({ page, api, loadWidget }) => {
    api.setChatReply({ text: 'An overview.' });
    await loadWidget({ attrs: EMBEDDED });
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();

    await page.evaluate(() => document.querySelector('.e2e-widget')?.setAttribute('data-query', 'green scarves'));

    await expect.poll(() => lastChatParams(api)?.get('q')).toBe('green scarves');
  });
});
