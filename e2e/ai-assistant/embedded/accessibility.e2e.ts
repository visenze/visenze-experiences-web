
import { a11yViolations } from '../../fixtures/a11y';
import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

test.describe('ai-assistant / accessibility', () => {
  test('TC-AA-34 the embedded overview has no accessibility violations', { tag: '@a11y' }, async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'embedded', 'data-query': 'red running shoes' } });
    await expect(page.getByRole('button', { name: 'See Results' })).toBeVisible();

    expect(await a11yViolations(page)).toEqual([]);
  });
});
