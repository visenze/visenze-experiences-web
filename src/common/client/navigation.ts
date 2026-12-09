import type { DockedNavigationMode, NavigateRequest, WidgetConfig } from '../wigmix-core';

type ClickModifiers = Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

// A click the browser would treat as "follow the link here". Anything else (new tab, new window, download) must keep
// its default behaviour, so it never reaches the host's handler.
export const isPlainPrimaryClick = (event: ClickModifiers): boolean => (
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
);

// Only web pages are offered to the host: mailto:, tel:, javascript: and the like are the browser's to handle, and a router
// handed one of them would break it.
const isWebUrl = (url: string): boolean => {
  try {
    const { protocol } = new URL(url, window.location.href);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

// Calls the host's onNavigate and reports whether it claimed the navigation, which only an exact `true` does. A throw is
// logged and treated as "not claimed" so a broken handler can never strand the visitor on a dead link.
export const runOnNavigate = (
  onNavigate: NonNullable<WidgetConfig['callbacks']>['onNavigate'],
  request: NavigateRequest,
): boolean => {
  if (typeof onNavigate !== 'function' || !isWebUrl(request.url)) {
    return false;
  }
  try {
    return onNavigate(request) === true;
  } catch (error) {
    console.error('[wigmix] callbacks.onNavigate threw; navigating normally instead.', error);
    return false;
  }
};

type Popup = NonNullable<WidgetConfig['customizations']['popup']>;
type Callbacks = NonNullable<WidgetConfig['callbacks']>;

const NAVIGATION_MODES: DockedNavigationMode[] = ['reload', 'callback', 'newtab'];

// Only a docked panel has a navigation mode; the modal (including the narrow-window fallback) always navigates normally.
export const resolveNavigationMode = (popup: Partial<Popup> | undefined, isDocked: boolean): DockedNavigationMode => {
  const configured = popup?.dockedNavigation;
  return isDocked && configured && NAVIGATION_MODES.includes(configured) ? configured : 'reload';
};

// Misconfigurations that would otherwise be silent dead ends. Shown once per mount, so a merchant testing a mode sees them.
export const navigationWarnings = (mode: DockedNavigationMode, callbacks: Partial<Callbacks> | undefined): string[] => {
  const warnings: string[] = [];
  if (mode === 'callback' && typeof callbacks?.onNavigate !== 'function') {
    warnings.push('[wigmix] customizations.popup.dockedNavigation is "callback" but callbacks.onNavigate is not defined, so links navigate normally.');
  }
  if (mode !== 'reload' && typeof callbacks?.onProductClick === 'function') {
    warnings.push(`[wigmix] dockedNavigation "${mode}" does not apply to product cards because callbacks.onProductClick is defined; it takes precedence.`);
  }
  return warnings;
};
