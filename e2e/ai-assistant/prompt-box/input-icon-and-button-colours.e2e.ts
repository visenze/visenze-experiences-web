import { expect, test } from '../../fixtures/test';
import { boxInput, boxSend, panel, promptBoxConfig, SEND_ICON_URL } from '../prompt-box-helpers';

test.use({ widget: 'ai-assistant' });

const PB = { 'data-entry': 'prompt-box' };

test.describe('ai-assistant / prompt box / input icon and button colours', () => {
  test('TC-AA-264 shows no icon in the input by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB });

    await expect(page.getByTestId('prompt-box-input-field').locator('img')).toHaveCount(0);
  });

  test('TC-AA-265 shows the configured input icon before the text box', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ inputIcon: { url: SEND_ICON_URL } }) });

    const icon = page.getByTestId('prompt-box-input-field').locator('img');
    await expect(icon).toHaveCount(1);
    await expect(icon).toHaveAttribute('src', SEND_ICON_URL);
    const iconBox = (await icon.boundingBox())!;
    const inputBox = (await boxInput(page).boundingBox())!;
    expect(iconBox.x).toBeLessThan(inputBox.x);
  });

  test('TC-AA-266 sizes the input icon with height and width, defaulting the height to 20', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ inputIcon: { url: SEND_ICON_URL, height: 30, width: 50 } }) });
    const icon = page.getByTestId('prompt-box-input-field').locator('img');
    await expect(icon).toHaveCSS('height', '30px');
    await expect(icon).toHaveCSS('width', '50px');
  });

  test('TC-AA-267 defaults the input icon height to 20 pixels', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ inputIcon: { url: SEND_ICON_URL } }) });

    await expect(page.getByTestId('prompt-box-input-field').locator('img')).toHaveCSS('height', '20px');
  });

  test('TC-AA-268 uses the widget accent colours for the send button by default', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB });

    // inverted accent: black button, white arrow (generalLayout.fontColor / backgroundColor defaults)
    await expect(boxSend(page)).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    await expect(boxSend(page)).toHaveCSS('color', 'rgb(255, 255, 255)');
  });

  test('TC-AA-269 applies buttonColors to the send button', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: PB, config: promptBoxConfig({ buttonColors: { backgroundColor: '#112233', fontColor: '#ffeedd' } }) });

    await expect(boxSend(page)).toHaveCSS('background-color', 'rgb(17, 34, 51)');
    await expect(boxSend(page)).toHaveCSS('color', 'rgb(255, 238, 221)');
  });

  test('TC-AA-270 applies buttonColors to the Find Similar button too', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: { ...PB, 'data-pid': 'pid-1' },
      config: promptBoxConfig({ findSimilar: { enabled: true }, buttonColors: { backgroundColor: '#112233', fontColor: '#ffeedd' } }),
    });

    const button = panel(page).getByRole('button', { name: 'Find Similar' });
    await expect(button).toHaveCSS('background-color', 'rgb(17, 34, 51)');
    await expect(button).toHaveCSS('color', 'rgb(255, 238, 221)');
  });

  test('TC-AA-271 uses the dark variants of buttonColors in dark mode', async ({ page, loadWidget }) => {
    await loadWidget({
      attrs: PB,
      config: promptBoxConfig(
        { buttonColors: { backgroundColor: '#112233', fontColor: '#ffeedd', backgroundColorDark: '#334455', fontColorDark: '#aabbcc' } },
        { generalLayout: { darkModeDefault: true } },
      ),
    });

    await expect(boxSend(page)).toHaveCSS('background-color', 'rgb(51, 68, 85)');
    await expect(boxSend(page)).toHaveCSS('color', 'rgb(170, 187, 204)');
  });
});
