import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/test';
import { isSmallScreen, openFrom } from '../drawer-helpers';
import { chatWindow } from '../helpers';

test.use({ widget: 'ai-assistant' });

const BASIC = { 'data-entry': 'basic' };

test.describe('ai-assistant / drawer / chatPosition', () => {
  const edges = async (page: Page): Promise<{ left: number; right: number; width: number; vw: number }> => {
    await page.waitForTimeout(600); // the slide-in animation
    const box = (await chatWindow(page).boundingBox())!;
    const vw = page.viewportSize()!.width;
    return { left: box.x, right: box.x + box.width, width: box.width, vw };
  };

  test('TC-AA-218 by default the drawer opens on the right', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC });
    await openFrom(page);

    const { left, right, vw, width } = await edges(page);
    if (isSmallScreen(page)) {
      expect(Math.round(width)).toBe(vw);
    } else {
      expect(Math.round(right)).toBe(vw);
      expect(left).toBeGreaterThan(100);
    }
  });

  test('TC-AA-219 chatPosition "left" opens the drawer on the left on desktop', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { aiAssistant: { chatPosition: 'left' } } } });
    await openFrom(page);

    const { left, right, vw, width } = await edges(page);
    if (isSmallScreen(page)) {
      expect(Math.round(width)).toBe(vw);
    } else {
      expect(Math.round(left)).toBe(0);
      expect(right).toBeLessThan(vw - 100);
    }
  });

  test('TC-AA-220 chatPosition "right" opens the drawer on the right on desktop', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { aiAssistant: { chatPosition: 'right' } } } });
    await openFrom(page);

    const { left, right, vw, width } = await edges(page);
    if (isSmallScreen(page)) {
      expect(Math.round(width)).toBe(vw);
    } else {
      expect(Math.round(right)).toBe(vw);
      expect(left).toBeGreaterThan(100);
    }
  });

  test('TC-AA-221 with chatPosition unset the drawer follows popup.position', async ({ page, loadWidget }) => {
    await loadWidget({ attrs: BASIC, config: { customizations: { aiAssistant: { chatPosition: null }, popup: { position: 'left' } } } });
    await openFrom(page);

    const { left, right, vw, width } = await edges(page);
    if (isSmallScreen(page)) {
      expect(Math.round(width)).toBe(vw);
    } else {
      expect(Math.round(left)).toBe(0);
      expect(right).toBeLessThan(vw - 100);
    }
  });
});
