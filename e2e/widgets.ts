import widgetsJson from './widgets.json';

/**
 * Registry of widgets covered by e2e: see widgets.json (kept as JSON so the scripts in e2e/scripts can read it too).
 * To cover a new widget run `npm run e2e:new -- widget <name> <CODE>`; it adds the entry, a first test and the widget doc.
 *
 *  - code:     2-3 letters used in test-case IDs, e.g. "AA" -> TC-AA-01
 *  - selector: CSS class the host page container uses (it is also set as `displaySettings.cssSelector`)
 *  - config:   optional config deep-merged over the defaults and passed to `initWidget`
 */
export interface WidgetEntry {
  code: string;
  selector: string;
  config?: Record<string, unknown>;
}

export const WIDGETS: Record<WidgetName, WidgetEntry> = widgetsJson;
export type WidgetName = keyof typeof widgetsJson;
export const WIDGET_NAMES = Object.keys(widgetsJson) as WidgetName[];
