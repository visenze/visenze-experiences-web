import type { DockLayout, DockSide } from '../hooks/use-docked-page-push';

// What survives a page load while the docked assistant is open, so the next page can bring it back at once. Held in
// sessionStorage: it belongs to this tab's visit, and goes away with it. The optional head pre-script reads the same value
// (see docs/docked-mode.md), which is why the side, width and selector are kept and not just `open`.
export interface DockState {
  open: boolean;
  side: DockSide;
  width: number;
  layout: DockLayout;
  selector?: string;
}

const DOCK_STATE_STORAGE_PREFIX = 'visenze_docked_state_';

export const buildDockStateKey = (placementId: string | number): string => `${DOCK_STATE_STORAGE_PREFIX}${placementId}`;

const isDockState = (value: unknown): value is DockState => {
  const candidate = value as Partial<DockState> | null;
  return !!candidate
    && typeof candidate.open === 'boolean'
    && (candidate.side === 'left' || candidate.side === 'right')
    && typeof candidate.width === 'number'
    && (candidate.layout === 'pushed' || candidate.layout === 'overlay');
};

export const loadDockState = (key: string): DockState | undefined => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) {
      return undefined;
    }
    const parsed: unknown = JSON.parse(raw);
    return isDockState(parsed) ? parsed : undefined;
  } catch {
    // Malformed, or storage blocked (private mode, cookies disabled): nothing to restore.
    return undefined;
  }
};

export const saveDockState = (key: string, state: DockState): void => {
  try {
    sessionStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Storage blocked or full: the panel just won't be restored on the next page.
  }
};
