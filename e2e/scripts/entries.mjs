// Test files are organised as   e2e/<widget>/<entry>/<category>.e2e.ts   for a widget with several entry points
// (e.g. ai-assistant: basic, prompt-box, launcher, embedded, shared) and   e2e/<widget>/<category>.e2e.ts   for a widget with one view.
// The "entries" list of a widget in e2e/widgets.json gives each entry folder its readable label. The report, the generated docs and the
// run history all group by this path, so the folder a test file lives in is the only thing that decides where its cases are listed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const e2eDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const widgetRegistry = JSON.parse(fs.readFileSync(path.join(e2eDir, 'widgets.json'), 'utf8'));

/** The entries of a widget (empty list when it has a single view). */
export const entriesOf = (widget) => widgetRegistry[widget]?.entries ?? [];

/** The entry a test file belongs to (from its folder, `file` relative to e2e/), or null when the widget has no entries. */
export const entryOf = (widget, file) => entriesOf(widget).find((e) => String(file).startsWith(`${widget}/${e.id}/`)) ?? null;

/** The category of a test file: its path inside the widget (and entry) folder without ".e2e.ts", e.g. "voice/greetings". */
export const categoryOf = (widget, file) => {
  const entry = entryOf(widget, file);
  return String(file).slice(`${widget}/${entry ? `${entry.id}/` : ''}`.length).replace(/\.e2e\.ts$/, '');
};
