type Callback = () => void;
type HistoryMethod = 'pushState' | 'replaceState';
type HistoryFn = (this: History, ...args: unknown[]) => void;

// One entry per history method. `wrapper` stays set once created: if a host wrapped history after us, we cannot take our
// wrapper out of its chain, so it is kept (passing calls through with no subscribers) and reused by the next install instead
// of wrapping again, so repeated open/close cycles never grow the chain.
interface Patch {
  wrapper: HistoryFn | null;
  original: HistoryFn | null;
  leftBehind: boolean;
}

const subscribers = new Set<Callback>();
const patches: Record<HistoryMethod, Patch> = {
  pushState: { wrapper: null, original: null, leftBehind: false },
  replaceState: { wrapper: null, original: null, leftBehind: false },
};
let installed = false;

const notify = (): void => {
  // A copy, so a callback may unsubscribe (itself or another) while this runs; one broken subscriber must not stop the rest.
  Array.from(subscribers).forEach((callback) => {
    try {
      callback();
    } catch (error) {
      console.error('[wigmix] a location-change listener threw.', error);
    }
  });
};

const patch = (method: HistoryMethod): void => {
  const entry = patches[method];
  if (entry.leftBehind && entry.wrapper) {
    // Our wrapper is still in the chain under a host's own, unless the host has since taken its wrapper out by putting the
    // function we wrapped back: ours went with it, so history is wrapped again below.
    if (window.history[method] !== entry.original) {
      entry.leftBehind = false;
      return;
    }
    entry.leftBehind = false;
  }
  const original = window.history[method] as HistoryFn;
  const wrapper: HistoryFn = function wrapped(this: History, ...args): void {
    original.apply(this, args);
    notify();
  };
  entry.original = original;
  entry.wrapper = wrapper;
  window.history[method] = wrapper as never;
};

const unpatch = (method: HistoryMethod): void => {
  const entry = patches[method];
  if (!entry.wrapper || entry.leftBehind) {
    return;
  }
  // Only put the original back if nobody wrapped it again after us: restoring over a host's own wrapper would silently
  // remove it.
  if (window.history[method] === entry.wrapper) {
    window.history[method] = entry.original as never;
    entry.wrapper = null;
    entry.original = null;
  } else {
    entry.leftBehind = true;
  }
};

const install = (): void => {
  patch('pushState');
  patch('replaceState');
  window.addEventListener('popstate', notify);
  window.addEventListener('hashchange', notify);
  installed = true;
};

const uninstall = (): void => {
  window.removeEventListener('popstate', notify);
  window.removeEventListener('hashchange', notify);
  unpatch('pushState');
  unpatch('replaceState');
  installed = false;
};

// Calls `callback` after every client-side navigation (history.pushState/replaceState, back/forward, hash change). Shared
// and reference-counted: history is wrapped once however many subscribers there are, and restored after the last leaves.
// Returns the unsubscribe function.
export const onLocationChange = (callback: Callback): (() => void) => {
  subscribers.add(callback);
  if (!installed) {
    install();
  }
  return (): void => {
    subscribers.delete(callback);
    if (subscribers.size === 0 && installed) {
      uninstall();
    }
  };
};
