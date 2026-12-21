import type { Locator } from '@playwright/test';
import { expect, test } from '../../fixtures/test';
import { chatHeading, openFrom } from '../drawer-helpers';
import { chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };
const css = (locator: Locator, prop: string): Promise<string> => locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

test.describe('ai-assistant / drawer / chat title', () => {
  test('TC-AA-222 aiAssistant.chatTitle replaces the header title and the dialog name', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { aiAssistant: { chatTitle: 'Fitzy the Stylist' } } } });

    await openFrom(page);

    await expect(chatHeading(page)).toHaveText('Fitzy the Stylist');
    await expect(chatWindow(page)).toHaveAccessibleName('Fitzy the Stylist');
  });

  test('TC-AA-223 without chatTitle the header falls back to chatbot.title', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { chatbot: { title: 'Chatbot Title' } } } });

    await openFrom(page);

    await expect(chatHeading(page)).toHaveText('Chatbot Title');
  });

  test('TC-AA-224 chatTitle wins over chatbot.title', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { chatbot: { title: 'Chatbot Title' }, aiAssistant: { chatTitle: 'AI Title' } } } });

    await openFrom(page);

    await expect(chatHeading(page)).toHaveText('AI Title');
  });

  test('TC-AA-225 a blank chatTitle falls back to chatbot.title', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { chatbot: { title: 'Chatbot Title' }, aiAssistant: { chatTitle: '   ' } } } });

    await openFrom(page);

    await expect(chatHeading(page)).toHaveText('Chatbot Title');
  });

  test('TC-AA-226 chatTitleFontSize sets the title size in pixels', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { aiAssistant: { chatTitleFontSize: 31 } } } });

    await openFrom(page);

    expect(await css(chatHeading(page).locator('span').first(), 'font-size')).toBe('31px');
  });
});
