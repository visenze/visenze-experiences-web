import type { Page, Response } from '@playwright/test';

/**
 * Live tests: resolves with the first real backend response whose URL matches `pattern`. Start waiting BEFORE the action
 * that triggers the call (e.g. before loadWidget), then `expect((await response).ok()).toBe(true)`.
 * Real searches and AI replies are slower than mocks, hence the long timeout.
 */
export const backendResponse = (page: Page, pattern: RegExp, timeout = 60_000): Promise<Response> => page.waitForResponse(
  (r) => pattern.test(r.url()) && r.request().method() !== 'OPTIONS',
  { timeout },
);
