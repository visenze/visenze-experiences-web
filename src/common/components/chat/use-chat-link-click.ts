import { type MouseEvent as ReactMouseEvent, useCallback, useContext } from 'react';
import { isPlainPrimaryClick, runOnNavigate } from '../../client/navigation';
import { WidgetDataContext } from '../../types/contexts';
import { useDockedNavigationMode } from '../docked-panel/docked-navigation';

// Chat messages are rendered as an HTML string, so their links can't carry a React handler: one delegated click handler on
// the message container does it. In docked `callback` mode a plain click on a link is offered to callbacks.onNavigate; if the
// host returns true the default navigation is cancelled. Every other mode and click, links that open in a new tab, and
// non-web links (mailto:, tel:) leave the link exactly as rendered.
const useChatLinkClick = (): ((event: ReactMouseEvent<HTMLElement>) => void) => {
  const { widgetConfig } = useContext(WidgetDataContext);
  const mode = useDockedNavigationMode();
  const onNavigate = widgetConfig.callbacks?.onNavigate;

  return useCallback((event: ReactMouseEvent<HTMLElement>): void => {
    if (mode !== 'callback' || !onNavigate || !isPlainPrimaryClick(event)) {
      return;
    }
    const anchor = (event.target as HTMLElement).closest?.('a[href]') as HTMLAnchorElement | null;
    // A link set to open in a new tab (chatbot.links.openInNewTab) is left to the browser: handing it to a router would
    // navigate this tab instead.
    if (!anchor || !event.currentTarget.contains(anchor) || anchor.target === '_blank') {
      return;
    }
    if (runOnNavigate(onNavigate, { url: anchor.href, source: 'chat-link', event: event.nativeEvent })) {
      event.preventDefault();
    }
  }, [mode, onNavigate]);
};

export default useChatLinkClick;
