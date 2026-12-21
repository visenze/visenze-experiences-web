import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

export interface A11yViolation {
  rule: string;
  impact: string | null | undefined;
  help: string;
  /** How many elements break the rule, and the first one (CSS path, through shadow roots). */
  count: number;
  example: string;
}

/**
 * Runs axe-core (WCAG 2.1 A and AA rules) on the page as it is now, including inside the widget's shadow DOM.
 * Returns a short list that reads well in a failed `expect(...).toEqual([])`.
 *
 * `knownIssues`: rule ids to skip because they are already known and tracked (e.g. 'color-contrast'). Every entry
 * should have a comment saying where it is tracked; remove it once the widget is fixed.
 */
export const a11yViolations = async (page: Page, { knownIssues = [] as string[] } = {}): Promise<A11yViolation[]> => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .disableRules(knownIssues)
    .analyze();
  return results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    count: v.nodes.length,
    example: (v.nodes[0]?.target ?? []).map(String).join(' >> '),
  }));
};
