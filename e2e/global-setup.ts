import { execSync } from 'node:child_process';
import path from 'node:path';
import { WIDGET_NAMES } from './widgets';

/**
 * Builds the production bundle of every widget under test, so e2e always runs against what ships.
 *  - E2E_SKIP_BUILD=1      reuse the existing dist/ (fast iteration on a test)
 *  - E2E_WIDGETS=a,b       build only these widgets (default: every widget in e2e/widgets.ts)
 */
export default function globalSetup(): void {
  if (process.env['E2E_SKIP_BUILD']) {
    return;
  }
  const widgets = process.env['E2E_WIDGETS']?.split(',').map((w) => w.trim()) ?? WIDGET_NAMES;
  widgets.forEach((widget) => {
    execSync(`npm run build:${widget}`, { cwd: path.resolve(__dirname, '..'), stdio: 'inherit' });
  });
}
