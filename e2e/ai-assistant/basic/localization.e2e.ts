
import { expect, test } from '../../fixtures/test';
import { callClient, chatHeading, exposeClient, openFrom, trigger } from '../drawer-helpers';
import { chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };

test.describe('ai-assistant / drawer / localization', () => {
  test('TC-AA-241 languageSettings.locale "es" translates the trigger and the chat title', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { languageSettings: { locale: 'es' } } });

    await expect(trigger(page, 'Asistente de estilo')).toBeVisible();
    await openFrom(page, 'Asistente de estilo');

    await expect(chatHeading(page)).toHaveText('Asistente de estilo');
  });

  test('TC-AA-242 localization.defaultLocale "fr" translates the widget, and "Start new chat" too', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: BASIC,
      config: { customizations: { localization: { defaultLocale: 'fr', defaultCurrency: 'USD', text: {} } } },
    });
    await expect(trigger(page, 'Assistant de style')).toBeVisible();
    await openFrom(page, 'Assistant de style');
    await expect(chatHeading(page)).toHaveText('Assistant de style');

    await chatWindow(page).getByRole('textbox').fill('bonjour');
    await chatWindow(page).getByRole('button', { name: /Send message|Envoyer/ }).click();

    await expect(chatWindow(page).getByRole('button', { name: 'Démarrer un nouveau chat' })).toBeVisible();
  });

  test('TC-AA-243 localization.text overrides widgetTitle, and the page can switch locale with updateLocale', async ({ page, loadWidget }) => {
    await exposeClient(page);
    await loadWidget({ attrs: BASIC, config: { customizations: { localization: { defaultLocale: 'en', defaultCurrency: 'USD', text: { en: { widgetTitle: 'Our Concierge' } } } } } });
    await openFrom(page);
    await expect(chatHeading(page)).toHaveText('Our Concierge');

    await callClient(page, 'updateLocale', ['es']);

    await expect(chatHeading(page)).toHaveText('Asistente de estilo');
  });
});
