#!/usr/bin/env node
// Scaffolding, so adding coverage is a one-liner:
//   npm run e2e:new -- case <widget> [<entry>/<category>] "what a shopper can now do or see"   append the next numbered test case
//        (<entry>/<category> = the test file e2e/<widget>/<entry>/<category>.e2e.ts, created if new; e.g. basic/trigger-button. A widget
//         without entry points: just <category>, default the widget's own file.)
//   npm run e2e:new -- widget <widget> <CODE>                             register a widget: test file, doc, registry entry
// Both finish by regenerating the docs.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const registryPath = path.join(root, 'e2e/widgets.json');
const widgets = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const [kind, widget, third] = process.argv.slice(2);
const fail = (msg) => { console.error(msg); process.exit(1); };
const regenerateDocs = () => execFileSync('node', ['e2e/scripts/generate-test-cases.mjs'], { cwd: root, stdio: 'inherit' });

if (kind === 'widget') {
  if (!widget || !third) fail('Usage: npm run e2e:new -- widget <widget-folder-name> <CODE>   e.g. widget camera-search CS');
  if (!fs.existsSync(path.join(root, 'src/official-widgets', widget))) fail(`src/official-widgets/${widget} does not exist.`);
  if (widgets[widget]) fail(`${widget} is already registered.`);
  if (!/^[A-Z]{2,3}$/.test(third)) fail('CODE must be 2-3 capital letters, e.g. CS.');
  if (Object.values(widgets).some((w) => w.code === third)) fail(`Code ${third} is already used by another widget.`);

  widgets[widget] = { code: third, selector: 'e2e-widget' };
  fs.writeFileSync(registryPath, `${JSON.stringify(widgets, null, 2)}\n`);
  const dir = path.join(root, 'e2e', widget);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${widget}.e2e.ts`), `import { expect, test } from '../fixtures/test';

test.use({ widget: '${widget}' });

test.describe('${widget}', () => {
  test('TC-${third}-01 renders the widget', async ({ page, loadWidget, consoleErrors }) => {
    // Add the container's data-* attributes the widget needs, e.g. { attrs: { 'data-pid': 'pid-1' } }.
    await loadWidget();

    // TODO: assert what a shopper sees, e.g. await expect(page.getByRole('button', { name: '...' })).toBeVisible();
    await expect(page.locator('.e2e-widget')).toBeAttached();
    expect(consoleErrors).toEqual([]);
  });
});
`);
  fs.writeFileSync(path.join(dir, 'README.md'), `# ${widget}: end-to-end tests

TODO: one paragraph on what the widget does, the \`data-*\` attributes it reads, and which backend calls the tests mock
(add new endpoints to \`mockApi\` in \`e2e/fixtures/api-mocks.ts\`).

Run only this widget: \`npm run e2e -- ${widget}\`. One case: \`npm run e2e -- TC-${third}-01\`.

## Test cases

`);
  regenerateDocs();
  console.log(`\nCreated e2e/${widget}/. Next: build it once (npm run build:${widget}), then npm run e2e -- ${widget} and fill in the TODOs.`);
} else if (kind === 'case') {
  const rest = process.argv.slice(4);
  // An optional "<entry>/<category>" argument (no spaces) before the title chooses the test file.
  const target = rest.length > 1 && /^[a-z0-9][a-z0-9/_-]*$/.test(rest[0]) ? rest.shift() : '';
  const title = rest.join(' ').trim();
  if (!widget || !title) fail('Usage: npm run e2e:new -- case <widget> [<entry>/<category>] "what a shopper can now do or see"');
  if (!widgets[widget]) fail(`Unknown widget "${widget}". Registered: ${Object.keys(widgets).join(', ')}`);
  const { code, entries = [] } = widgets[widget];
  if (entries.length > 0 && !entries.some((e) => target.startsWith(`${e.id}/`))) {
    fail(`${widget} has several entry points: say where the case belongs, as <entry>/<category>, with <entry> one of ${entries.map((e) => e.id).join(', ')}.\n`
      + `  e.g. npm run e2e:new -- case ${widget} ${entries[0].id}/trigger-button "${title}"`);
  }
  const file = path.join(root, 'e2e', widget, `${target || widget}.e2e.ts`);
  const dir = path.dirname(file);
  if (!fs.existsSync(file)) {
    const depth = '../'.repeat(path.relative(path.join(root, 'e2e'), dir).split(path.sep).length);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, `import { expect, test } from '${depth}fixtures/test';

test.use({ widget: '${widget}' });

test.describe('${widget} / ${target ? target.replaceAll('/', ' / ').replaceAll('-', ' ') : widget}', () => {
});
`);
  }

  // Next free number across all of the widget's test files.
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : f.name.endsWith('.e2e.ts') ? [path.join(d, f.name)] : []));
  const files = walk(path.join(root, 'e2e', widget));
  const used = files.flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(new RegExp(`TC-${code}-(\\d+)`, 'g'))].map((m) => Number(m[1])));
  // A new case takes the number after the highest one used by the widget.
  const id = `TC-${code}-${String(Math.max(0, ...used) + 1).padStart(2, '0')}`;

  const skeleton = `
test('${id} ${title.replaceAll("'", "\\'")}', async ({ page, api, loadWidget }) => {
  // Arrange: what the backend returns, and the widget on the page
  // api.setChatReply({ text: '...' });   // or api.setSearchResults([...])
  await loadWidget();

  // Act: do what a shopper does
  // await page.getByRole('button', { name: '...' }).click();

  // Assert: what they see, and what the widget sent
  // await expect(page.getByText('...')).toBeVisible();
  // expect(api.requestsTo(/.../)).toHaveLength(1);
  void page; void api; // remove once used
});
`;
  const current = fs.readFileSync(file, 'utf8');
  const end = current.lastIndexOf('});');
  const indented = skeleton.split('\n').map((l) => (l ? `  ${l}` : l)).join('\n');
  fs.writeFileSync(file, end >= 0 ? `${current.slice(0, end)}${indented.replace(/\n+$/, '\n')}${current.slice(end)}` : current + skeleton);
  regenerateDocs();
  console.log(`\nAdded ${id} to ${path.relative(root, file)}. Fill it in, then: npm run e2e -- ${id}`);
} else {
  fail('Usage:\n  npm run e2e:new -- case <widget> [<entry>/<category>] "<title>"\n  npm run e2e:new -- widget <widget-folder-name> <CODE>');
}
