import { a11yViolations } from '../../fixtures/a11y';
import { expect, test } from '../../fixtures/test';

test.use({ widget: 'ai-assistant' });

// Accessibility (WCAG 2.1 A + AA, checked by axe-core). A failure lists each broken rule, how many elements break it and the first one.

test.describe('ai-assistant / accessibility', () => {
  test('TC-AA-30 basic entry has no accessibility violations', { tag: '@a11y' }, async ({ page, loadWidget }) => {
    await loadWidget({ attrs: { 'data-entry': 'basic', 'data-pid': 'pid-1' } });
    // The widget lives in a shadow root, so wait for what the entry shows once it has rendered.
    await expect(page.getByRole('button', { name: 'Style Assistant' })).toBeVisible();

    expect(await a11yViolations(page)).toEqual([]);
  });
});
