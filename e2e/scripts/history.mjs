#!/usr/bin/env node
// Test-run history: every `npm run e2e` run is archived in e2e-history/ with its full HTML report, and
// e2e-history/index.html lists all runs (newest first) with their results.
//   node e2e/scripts/history.mjs serve    serve e2e-history/ at http://localhost:9400 (npm run e2e:history)
//   import { archiveRun } from './history.mjs'   used by run.mjs after each run
// The same folder can later be published as-is (e.g. GitHub Pages from CI). Keeps the last E2E_HISTORY_KEEP runs (default 30).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categoryOf, entriesOf, entryOf, widgetRegistry } from './entries.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const historyDir = path.join(root, 'e2e-history');
const latestResults = path.join(historyDir, '.latest-results.json');
const KEEP = Number(process.env.E2E_HISTORY_KEEP ?? 30);

const git = (...args) => {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim(); } catch { return ''; }
};
const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
const slug = (s) => s.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 40);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Failed test titles ("[project] TC-.. title") from Playwright's JSON report. */
const failedTests = (report) => {
  const out = [];
  const walk = (suite) => {
    (suite.specs ?? []).forEach((spec) => (spec.tests ?? []).forEach((t) => {
      if (t.status === 'unexpected') out.push(`[${t.projectName}] ${spec.title}`);
    }));
    (suite.suites ?? []).forEach(walk);
  };
  (report.suites ?? []).forEach(walk);
  return out;
};

const DEVICE = [['', 'Desktop'], ['-mobile', 'Phone'], ['-tablet', 'Tablet']];
const STATUS = { expected: ['pass', '✓'], unexpected: ['fail', '✗'], flaky: ['flaky', '~'], skipped: ['skip', '–'] };
const ID_RE = /^(TC-[A-Z]+-\d+)\s+(.+)$/;

/** Every test case of the run with its result per device: [{ widget, id, title, area, results: { Desktop: {status, note}, ... } }]. */
const collectCases = (report) => {
  const cases = new Map();
  const walk = (suite, area) => {
    (suite.specs ?? []).forEach((spec) => {
      const m = ID_RE.exec(spec.title);
      if (!m) return;
      (spec.tests ?? []).forEach((t) => {
        const widget = Object.keys(widgetRegistry).find((w) => t.projectName === w || t.projectName.startsWith(`${w}-`)) ?? t.projectName;
        const device = DEVICE.find(([suffix]) => t.projectName === `${widget}${suffix}`)?.[1] ?? t.projectName;
        const key = `${widget}|${m[1]}`;
        const entry = cases.get(key) ?? { widget, id: m[1], title: m[2], area, file: spec.file, results: {} };
        const note = (t.annotations ?? []).map((a) => a.description).filter(Boolean)[0]
          ?? t.results?.[0]?.errors?.[0]?.message?.split('\n')[0]?.replace(/\u001b\[[0-9;]*m/g, '') ?? '';
        entry.results[device] = { status: t.status, note };
        cases.set(key, entry);
      });
    });
    (suite.suites ?? []).forEach((child) => walk(child, child.title || area));
  };
  (report.suites ?? []).forEach((fileSuite) => walk(fileSuite, ''));
  return [...cases.values()].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
};

const countsOf = (cases) => {
  const c = { pass: 0, fail: 0, flaky: 0, skip: 0 };
  cases.forEach((k) => Object.values(k.results).forEach((r) => { c[(STATUS[r.status] ?? ['skip'])[0]] += 1; }));
  return c;
};
const countsHtml = (c) => `<span class="pass">${c.pass} passed</span>${c.fail ? ` <span class="fail">${c.fail} failed</span>` : ''}${c.flaky ? ` <span class="muted">${c.flaky} flaky</span>` : ''}${c.skip ? ` <span class="muted">${c.skip} skipped</span>` : ''}`;

/** <run>/cases.html: the run's results grouped by widget and, for widgets with entry points, by entry. */
const writeCasesPage = (runDir, summary, report) => {
  const cases = collectCases(report);
  const reportLink = (k) => `<a href="./report/index.html#?q=${encodeURIComponent(k.id)}"><code>${esc(k.id)}</code></a>`;
  // One device's results of a list of cases, as a table.
  const deviceTable = (list, device) => `<table><tbody>${list.map((k) => {
    const r = k.results[device];
    if (!r) return '';
    const [cls, mark] = STATUS[r.status] ?? ['skip', '?'];
    return `<tr><td class="s-${cls}" title="${esc(r.note)}">${mark}</td><td>${reportLink(k)}</td><td>${esc(k.title)}</td></tr>`;
  }).join('')}</tbody></table>`;
  const deviceCounts = (list, device) => countsHtml(countsOf(list.map((k) => ({ results: k.results[device] ? { [device]: k.results[device] } : {} }))));
  const openIfFailed = (list) => (countsOf(list).fail ? ' open' : '');
  // category -> device -> cases
  const categoryBlock = (widget, file, list) => `<details class="cat"${openIfFailed(list)}><summary><b>${esc(categoryOf(widget, file).replace(/[-/]/g, ' '))}</b> <span class="muted">${list.length} cases</span> · ${countsHtml(countsOf(list))}</summary>${
    DEVICE.map(([, device]) => `<details class="dev"${countsOf(list.map((k) => ({ results: k.results[device] ? { [device]: k.results[device] } : {} }))).fail ? ' open' : ''}><summary>${device} <span class="muted">${deviceCounts(list, device)}</span></summary>${deviceTable(list, device)}</details>`).join('')}</details>`;
  const categories = (widget, list) => {
    const byFile = new Map();
    list.forEach((k) => byFile.set(k.file, [...(byFile.get(k.file) ?? []), k]));
    return [...byFile.entries()].sort(([x], [y]) => x.localeCompare(y)).map(([file, l]) => categoryBlock(widget, file, l)).join('\n');
  };
  const widgetNames = [...new Set(cases.map((k) => k.widget))];
  const sections = widgetNames.map((widget) => {
    const list = cases.filter((k) => k.widget === widget);
    const entries = entriesOf(widget);
    const inner = entries.length === 0
      ? categories(widget, list)
      : entries.map((e) => [e, list.filter((k) => entryOf(widget, k.file)?.id === e.id)]).filter(([, l]) => l.length > 0)
        .map(([e, l]) => `<details class="entry"${openIfFailed(l)}><summary><b>${esc(e.label)}</b> <span class="muted">${l.length} cases</span> · ${countsHtml(countsOf(l))}</summary>${categories(widget, l)}</details>`).join('\n');
    return `<details class="widget" open><summary><h2>${esc(widget)}</h2> <span class="muted">${list.length} cases</span> · ${countsHtml(countsOf(list))}</summary>${inner}</details>`;
  }).join('\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Test cases by widget and entry</title>
<style>${PAGE_CSS}
  details.widget > summary { cursor: pointer; } details.widget h2 { display: inline; font-size: 18px; }
  details details { margin: 8px 0 8px 18px; } summary { cursor: pointer; padding: 4px 0; } details.cat > summary { text-transform: capitalize; }
  details.dev table { min-width: 0; margin-left: 4px; } details.dev td { padding: 3px 10px; } td[class^="s-"] { text-align: center; font-weight: 700; width: 24px; } .s-pass { color: var(--ok); } .s-fail { color: var(--bad); } .s-flaky, .s-skip { color: var(--muted); }
</style></head>
<body>
<h1>Test cases by widget and entry</h1>
<p>${esc(MODE_LABEL[summary.mode] ?? summary.mode)} run of ${esc(new Date(summary.startedAt).toLocaleString())} on <code>${esc(summary.branch)}</code>. Widget › entry › category › device. ✓ passed · ✗ failed · – skipped (hover a mark for the reason). <a href="./report/index.html">Open the full report</a> · <a href="../index.html">All runs</a></p>
${sections || '<p>No cases.</p>'}
</body></html>
`;
  fs.writeFileSync(path.join(runDir, 'cases.html'), html);
};

/** Archives the run that just finished (its HTML report + a summary) and rebuilds the index page. */
export const archiveRun = ({ mode, widgets }) => {
  if (!fs.existsSync(latestResults)) return null;
  const report = JSON.parse(fs.readFileSync(latestResults, 'utf8'));
  const { expected = 0, unexpected = 0, flaky = 0, skipped = 0 } = report.stats ?? {};
  if (expected + unexpected + flaky + skipped === 0) {
    fs.rmSync(latestResults, { force: true });
    return null; // nothing ran (e.g. a syntax error in a test file): not worth a history entry
  }
  const started = new Date(report.stats?.startTime ?? Date.now());
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  const commit = git('rev-parse', '--short', 'HEAD');
  const dirty = git('status', '--porcelain') !== '';
  const id = `${stamp(started)}_${mode}_${slug(branch || 'no-branch')}_${commit || 'no-commit'}`;
  const runDir = path.join(historyDir, id);
  fs.mkdirSync(runDir, { recursive: true });
  const reportDir = path.join(root, 'playwright-report');
  if (fs.existsSync(reportDir)) fs.cpSync(reportDir, path.join(runDir, 'report'), { recursive: true });
  const summary = {
    id,
    startedAt: started.toISOString(),
    durationMs: Math.round(report.stats?.duration ?? 0),
    mode,
    widgets,
    branch,
    commit,
    uncommittedChanges: dirty,
    passed: report.stats?.expected ?? 0,
    failed: report.stats?.unexpected ?? 0,
    flaky: report.stats?.flaky ?? 0,
    skipped: report.stats?.skipped ?? 0,
    failedTests: failedTests(report),
  };
  fs.writeFileSync(path.join(runDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  writeCasesPage(runDir, summary, report);
  fs.rmSync(latestResults, { force: true });
  pruneAndIndex();
  return runDir;
};

const readRuns = () => fs.readdirSync(historyDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(historyDir, d.name, 'summary.json')))
  .map((d) => JSON.parse(fs.readFileSync(path.join(historyDir, d.name, 'summary.json'), 'utf8')))
  .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

const pruneAndIndex = () => {
  const runs = readRuns();
  runs.slice(KEEP).forEach((r) => fs.rmSync(path.join(historyDir, r.id), { recursive: true, force: true }));
  writeIndex(runs.slice(0, KEEP));
};

const PAGE_CSS = `  :root { --bg: #fff; --fg: #1f2328; --muted: #656d76; --line: #d0d7de; --ok: #1a7f37; --bad: #cf222e; --row: #f6f8fa; }
  @media (prefers-color-scheme: dark) { :root { --bg: #0d1117; --fg: #e6edf3; --muted: #8d96a0; --line: #30363d; --ok: #3fb950; --bad: #f85149; --row: #161b22; } }
  body { margin: 0; padding: 24px 16px; background: var(--bg); color: var(--fg); font: 14px/1.5 system-ui, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; } p { color: var(--muted); margin: 0 0 16px; }
  .wrap { overflow-x: auto; } table { border-collapse: collapse; width: 100%; min-width: 760px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { color: var(--muted); font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
  tr:hover td { background: var(--row); } .num { white-space: nowrap; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 8px; }
  tr.ok .dot { background: var(--ok); } tr.bad .dot { background: var(--bad); }
  .pass { color: var(--ok); } .fail { color: var(--bad); } .muted { color: var(--muted); }
  code { font-size: 12px; } a { color: inherit; } details { margin-top: 4px; } ul { margin: 4px 0 0; padding-left: 18px; }
`;

const MODE_LABEL = { behaviour: 'Behaviour + accessibility (mocked backend)', visual: 'Screenshots', live: 'Real backend (smoke)', real: 'All cases, real backend' };

const writeIndex = (runs) => {
  const rows = runs.map((r) => {
    const ok = r.failed === 0;
    const total = r.passed + r.failed + r.flaky + r.skipped;
    const failedList = r.failedTests.length
      ? `<details><summary>${r.failedTests.length} failed</summary><ul>${r.failedTests.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>` : '';
    return `<tr class="${ok ? 'ok' : 'bad'}">
  <td><span class="dot"></span>${esc(new Date(r.startedAt).toLocaleString())}</td>
  <td>${esc(MODE_LABEL[r.mode] ?? r.mode)}</td>
  <td>${esc(r.widgets.length ? r.widgets.join(', ') : 'all widgets')}</td>
  <td><code>${esc(r.branch)}</code> <code>${esc(r.commit)}</code>${r.uncommittedChanges ? ' <span class="muted">+ local changes</span>' : ''}</td>
  <td class="num"><b class="pass">${r.passed}</b> / ${total}${r.failed ? ` <b class="fail">${r.failed} failed</b>` : ''}${r.flaky ? ` <span class="muted">${r.flaky} flaky</span>` : ''}${r.skipped ? ` <span class="muted">${r.skipped} skipped</span>` : ''}${failedList}</td>
  <td class="num">${(r.durationMs / 1000).toFixed(0)}s</td>
  <td><a href="./${encodeURIComponent(r.id)}/report/index.html">Open report</a>${fs.existsSync(path.join(historyDir, r.id, 'cases.html')) ? `<br><a href="./${encodeURIComponent(r.id)}/cases.html">By widget / entry</a>` : ''}</td>
</tr>`;
  }).join('\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>E2E test history</title>
<style>
${PAGE_CSS}
</style></head>
<body>
<h1>E2E test history</h1>
<p>${runs.length} run${runs.length === 1 ? '' : 's'}, newest first (the last ${KEEP} are kept). Each report has screenshots, videos, traces and screenshot diffs of its failures.</p>
<div class="wrap"><table>
<thead><tr><th>When</th><th>Kind</th><th>Widgets</th><th>Branch / commit</th><th>Result</th><th>Time</th><th></th></tr></thead>
<tbody>
${rows || '<tr><td colspan="7">No runs yet: run npm run e2e.</td></tr>'}
</tbody></table></div>
</body></html>
`;
  fs.writeFileSync(path.join(historyDir, 'index.html'), html);
};

// Minimal static server: Playwright's HTML report and trace viewer need http(s), not file://.
const serve = () => {
  if (!fs.existsSync(path.join(historyDir, 'index.html'))) {
    fs.mkdirSync(historyDir, { recursive: true });
    writeIndex(readRuns());
  }
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
    '.svg': 'image/svg+xml', '.webm': 'video/webm', '.zip': 'application/zip', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
  const port = Number(process.env.E2E_HISTORY_PORT ?? 9400);
  http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    let file = path.join(historyDir, urlPath);
    if (!file.startsWith(historyDir)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  }).listen(port, '127.0.0.1', () => console.log(`E2E test history: http://localhost:${port}/   (Ctrl+C to stop)`));
};

if (process.argv[2] === 'serve') serve();
if (process.argv[2] === 'index') { fs.mkdirSync(historyDir, { recursive: true }); writeIndex(readRuns()); }
