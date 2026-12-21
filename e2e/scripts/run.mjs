#!/usr/bin/env node
// Friendly runner:  npm run e2e -- [widget ...] [TC-XX-NN ...] [--fast] [--desktop] [--mobile] [--tablet] [--real] [--record] [--visual [--update]] [--ui] [--headed] [--debug]
//   npm run e2e                              every widget, desktop + phone + tablet (builds the widgets first)
//   npm run e2e -- ai-assistant              one widget (builds only that widget)
//   npm run e2e -- TC-AA-02                  one test case (the widget is derived from its code)
//   npm run e2e -- ai-assistant --fast       skip the build and reuse dist/ (build it once with npm run build:<widget>)
//   npm run e2e -- ai-assistant --desktop    desktop only (--mobile: phone only, --tablet: tablet only; combine them freely)
//   npm run e2e -- ai-assistant --visual     screenshot comparisons, run inside the Playwright Docker image
//   npm run e2e -- ai-assistant --visual --update   re-take the screenshot baselines (review them before committing)
//   npm run e2e -- ai-assistant --live       real-backend tests, with e2e/credentials.json or E2E_CREDENTIALS
//   npm run e2e -- --ui                      Playwright's UI mode (pick tests, watch them run)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { archiveRun } from './history.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const widgets = JSON.parse(fs.readFileSync(path.join(root, 'e2e/widgets.json'), 'utf8'));
const byCode = Object.fromEntries(Object.entries(widgets).map(([name, w]) => [w.code, name]));
const playwrightVersion = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/@playwright/test/package.json'), 'utf8')).version;
const DOCKER_IMAGE = `mcr.microsoft.com/playwright:v${playwrightVersion}-noble`;

const selectedWidgets = new Set();
const cases = [];
const passThrough = [];
const flags = new Set();

process.argv.slice(2).forEach((arg) => {
  const tc = /^TC-([A-Z]+)-\d+$/.exec(arg);
  if (['--fast', '--desktop', '--mobile', '--tablet', '--real', '--record', '--visual', '--update', '--live'].includes(arg)) flags.add(arg);
  else if (widgets[arg]) selectedWidgets.add(arg);
  else if (tc) {
    if (!byCode[tc[1]]) {
      console.error(`Unknown test-case code "${tc[1]}". Known: ${Object.keys(byCode).join(', ')}`);
      process.exit(1);
    }
    selectedWidgets.add(byCode[tc[1]]);
    cases.push(arg);
  } else passThrough.push(arg);
});

const run = (cmd, args, env = process.env) => spawnSync(cmd, args, { cwd: root, env, stdio: 'inherit' }).status ?? 1;
const targetWidgets = selectedWidgets.size > 0 ? [...selectedWidgets] : Object.keys(widgets);

const playwrightArgs = ['playwright', 'test', '-c', 'e2e/playwright.config.ts', ...passThrough];
if (flags.has('--update')) playwrightArgs.push('--update-snapshots');
const devicePicked = ['--desktop', '--mobile', '--tablet'].some((f) => flags.has(f));
if (selectedWidgets.size > 0 || devicePicked) {
  targetWidgets.forEach((w) => {
    if (!devicePicked || flags.has('--desktop')) playwrightArgs.push('--project', w);
    if (!devicePicked || flags.has('--mobile')) playwrightArgs.push('--project', `${w}-mobile`);
    if (!devicePicked || flags.has('--tablet')) playwrightArgs.push('--project', `${w}-tablet`);
  });
}
if (cases.length > 0) playwrightArgs.push('-g', cases.join('|'));

let status;
if (flags.has('--visual')) {
  // The bundle is built on this machine (it does not depend on the OS); only the browser runs in Docker, so every
  // screenshot is taken with the same fonts and rendering wherever it runs.
  if (!flags.has('--fast')) {
    for (const w of targetWidgets) {
      if (run('npm', ['run', `build:${w}`]) !== 0) process.exit(1);
    }
  }
  const user = os.userInfo();
  status = run('docker', [
    'run', '--rm', '--ipc=host', '--user', `${user.uid}:${user.gid}`,
    '-v', `${root}:/work`, '-w', '/work',
    '-e', 'E2E_VISUAL=1', '-e', 'E2E_SKIP_BUILD=1', '-e', 'HOME=/tmp',
    DOCKER_IMAGE, 'npx', ...playwrightArgs,
  ]);
  if (status !== 0 && !flags.has('--update')) {
    console.error('\nScreenshots differ. Open the report (npm run e2e:report) to compare expected, actual and the diff.'
      + '\nIf the change is intended, re-take the baselines with --visual --update and review the new PNGs before committing.');
  }
} else {
  const env = { ...process.env };
  if (flags.has('--live')) env.E2E_LIVE = '1';
  if (flags.has('--real')) env.E2E_API = 'real';
  if (flags.has('--record')) env.E2E_RECORD = '1';
  if (flags.has('--fast')) env.E2E_SKIP_BUILD = '1';
  else if (selectedWidgets.size > 0) env.E2E_WIDGETS = targetWidgets.join(',');
  status = run('npx', playwrightArgs, env);
  if (status !== 0) {
    console.error('\nSomething failed. Browse the results with: npm run e2e:report   (screenshots, videos and traces are in test-results/)');
  }
}
// Archive this run (its HTML report + a summary) in e2e-history/; browse all runs with `npm run e2e:history`.
if (!passThrough.includes('--list') && !passThrough.includes('--ui')) {
  const mode = flags.has('--visual') ? 'visual' : flags.has('--live') ? 'live' : flags.has('--real') ? 'real' : 'behaviour';
  const archived = archiveRun({ mode, widgets: [...selectedWidgets] });
  if (archived) console.log(`\nSaved to ${path.relative(root, archived)}. All runs: npm run e2e:history`);
}
process.exit(status);
