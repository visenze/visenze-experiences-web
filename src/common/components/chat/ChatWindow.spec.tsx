import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import ChatWindow from './ChatWindow';
import type { Chat } from './use-chat';
import { DEFAULT_CUSTOMIZATIONS } from '../../../official-widgets/ai-search-launcher/default-config';
import { createMockWidgetClient, createWidgetConfig } from '../../test-utils';
import { WidgetDataContext } from '../../types/contexts';
import type { DockedNavigationMode, WidgetConfig } from '../../wigmix-core';
import { DockedNavigationProvider } from '../docked-panel/docked-navigation';

const messages = {
  a11yAssistantThinking: 'Assistant is thinking',
  a11yChatMessages: 'Chat messages',
  a11yProductResultsShown: '{count} products shown',
  a11yScrollToLatestMessage: 'Scroll to latest message',
  a11ySuggestedReplies: 'Suggested replies',
  a11yUploadedImage: 'Uploaded image',
  nowDescribing: 'Now describing',
  showMore: 'Show more...',
};

const createChat = (overrides: Partial<Chat> = {}): Chat => ({
  chatId: '',
  requestId: '',
  author: 'user',
  messages: [],
  ...overrides,
});

const widgetConfig = createWidgetConfig(DEFAULT_CUSTOMIZATIONS);
const { widgetClient } = createMockWidgetClient(widgetConfig, 'wigmix_ai_search_launcher');

// Split from renderChatWindow so a scrollAnchor test can build a second tree (same chats prop
// identity aside) to pass to the render result's own `rerender`, which is what actually re-runs
// ChatWindow's content-growth effect — a plain second renderChatWindow call would mount a whole
// new, unrelated instance instead.
const buildChatWindowTree = (
  chats: Chat[],
  hideInitialUserMessage?: boolean,
  scrollAnchor?: 'top' | 'bottom',
): JSX.Element => (
  <WidgetDataContext.Provider value={{ widgetConfig, widgetClient, darkMode: false, locale: 'en' }}>
    <IntlProvider messages={messages} locale='en' defaultLocale='en'>
      <ChatWindow
        isWaiting={false}
        chats={chats}
        latestMessage=''
        suggestions={[]}
        showAllSuggestions={false}
        setShowAllSuggestions={jest.fn()}
        sendMessage={jest.fn()}
        wishlistPids={[]}
        setIsInWishlist={jest.fn()}
        pwPrefix='test'
        hideInitialUserMessage={hideInitialUserMessage}
        scrollAnchor={scrollAnchor}
      />
    </IntlProvider>
  </WidgetDataContext.Provider>
);

const renderChatWindow = (
  chats: Chat[],
  hideInitialUserMessage?: boolean,
  scrollAnchor?: 'top' | 'bottom',
): ReturnType<typeof render> => render(buildChatWindowTree(chats, hideInitialUserMessage, scrollAnchor));

// Covers hideInitialUserMessage's narrow contract from both sides (ChatWindow.tsx) — regression
// coverage requested on review: the opt-in branch had no test asserting the first user row is
// actually absent, nor that later rows (of any author, including a follow-up 'user' row) stay
// visible, so an index/author typo in that condition could silently hide the wrong message.
describe('ChatWindow hideInitialUserMessage', () => {
  it("hides only the first row when it's the user's initial query and hideInitialUserMessage is true", () => {
    const chats: Chat[] = [
      createChat({ author: 'user', messages: ['first query'] }),
      createChat({ author: 'bot', messages: ['bot reply'] }),
      createChat({ author: 'user', messages: ['follow-up query'] }),
    ];

    renderChatWindow(chats, true);
    // Scoped to the visible log, not the whole document: the sr-only accessible-status region
    // (a separate live-region sibling) also echoes the last chat's text, which would otherwise
    // make a plain screen.getByText ambiguous whenever that text happens to be the final message.
    const log = within(screen.getByRole('log'));

    expect(log.queryByText('first query')).toBeNull();
    expect(log.getByText('bot reply')).toBeTruthy();
    expect(log.getByText('follow-up query')).toBeTruthy();
  });

  it('renders every row, including the initial user query, when hideInitialUserMessage is unset', () => {
    const chats: Chat[] = [
      createChat({ author: 'user', messages: ['first query'] }),
      createChat({ author: 'bot', messages: ['bot reply'] }),
    ];

    renderChatWindow(chats);
    const log = within(screen.getByRole('log'));

    expect(log.getByText('first query')).toBeTruthy();
    expect(log.getByText('bot reply')).toBeTruthy();
  });
});

// jsdom never computes real layout, so scrollHeight/clientHeight default to 0 regardless of
// content — Object.defineProperty stands in for "the pane has more content than fits" so the
// scroll-to-bottom behavior (scrollTop = scrollHeight) is actually observable here.
describe('ChatWindow scrollAnchor', () => {
  it('auto-scrolls to follow new content by default (scrollAnchor unset)', () => {
    const initialChats: Chat[] = [createChat({ author: 'user', messages: ['first query'] })];
    const { rerender } = renderChatWindow(initialChats);
    const log = screen.getByRole('log') as HTMLDivElement;
    Object.defineProperty(log, 'scrollHeight', { value: 1000, configurable: true });
    log.scrollTop = 0;

    const grownChats: Chat[] = [...initialChats, createChat({ author: 'bot', messages: ['bot reply'] })];
    rerender(buildChatWindowTree(grownChats));

    expect(log.scrollTop).toBe(1000);
  });

  it('never auto-scrolls when scrollAnchor is "top", so the topmost content stays in view as new content streams in', () => {
    const initialChats: Chat[] = [createChat({ author: 'user', messages: ['first query'] })];
    const { rerender } = renderChatWindow(initialChats, false, 'top');
    const log = screen.getByRole('log') as HTMLDivElement;
    Object.defineProperty(log, 'scrollHeight', { value: 1000, configurable: true });
    log.scrollTop = 0;

    const grownChats: Chat[] = [...initialChats, createChat({ author: 'bot', messages: ['bot reply'] })];
    rerender(buildChatWindowTree(grownChats, false, 'top'));

    expect(log.scrollTop).toBe(0);
  });
});

describe('ChatWindow structured welcome', () => {
  const welcomeConfig = createWidgetConfig({
    ...DEFAULT_CUSTOMIZATIONS,
    chatbot: { ...DEFAULT_CUSTOMIZATIONS.chatbot, welcomeScreen: { enabled: true, title: 'Hi, I\'m Fitzy', intro: 'Intro', suggestions: ['Chip A'] } },
  });
  const renderWelcome = (chats: Chat[], sendMessage = jest.fn()): ReturnType<typeof render> => render(
    <WidgetDataContext.Provider value={{ widgetConfig: welcomeConfig, widgetClient, darkMode: false, locale: 'en' }}>
      <IntlProvider messages={messages} locale='en' defaultLocale='en'>
        <ChatWindow
          isWaiting={false}
          chats={chats}
          latestMessage=''
          suggestions={[]}
          showAllSuggestions={false}
          setShowAllSuggestions={jest.fn()}
          sendMessage={sendMessage}
          wishlistPids={[]}
          setIsInWishlist={jest.fn()}
          pwPrefix='test'
        />
      </IntlProvider>
    </WidgetDataContext.Provider>,
  );

  it('shows the welcome in an empty conversation and sends a clicked chip as a message', () => {
    const sendMessage = jest.fn();
    renderWelcome([], sendMessage);
    expect(screen.getByText('Hi, I\'m Fitzy')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chip A' }));
    expect(sendMessage).toHaveBeenCalledWith('Chip A');
  });

  it('hides the welcome once the user has sent a message', () => {
    renderWelcome([createChat({ author: 'user', messages: ['hello'] })]);
    expect(screen.queryByText('Hi, I\'m Fitzy')).toBeNull();
  });

  it('does not show the welcome when it is not configured', () => {
    renderChatWindow([]);
    expect(screen.queryByText('Hi, I\'m Fitzy')).toBeNull();
  });
});

describe('ChatWindow links and error messages', () => {
  const styledConfig = createWidgetConfig({
    ...DEFAULT_CUSTOMIZATIONS,
    chatbot: {
      ...DEFAULT_CUSTOMIZATIONS.chatbot,
      links: { fontColor: '#123456', fontColorDark: '#ABCDEF' },
      errorMessage: {
        fontColor: '#7F1D1D',
        fontColorDark: '#FECACA',
        backgroundColor: '#FEE2E2',
        backgroundColorDark: '#450A0A',
        border: { width: 2, color: '#DC2626', colorDark: '#F87171' },
      },
    },
  });
  const renderStyled = (chats: Chat[], darkMode = false): ReturnType<typeof render> => render(
    <WidgetDataContext.Provider value={{ widgetConfig: styledConfig, widgetClient, darkMode, locale: 'en' }}>
      <IntlProvider messages={messages} locale='en' defaultLocale='en'>
        <ChatWindow
          isWaiting={false}
          chats={chats}
          latestMessage=''
          suggestions={[]}
          showAllSuggestions={false}
          setShowAllSuggestions={jest.fn()}
          sendMessage={jest.fn()}
          wishlistPids={[]}
          setIsInWishlist={jest.fn()}
          pwPrefix='test'
        />
      </IntlProvider>
    </WidgetDataContext.Provider>,
  );

  it('renders a link in a bot message as a clickable anchor in the configured color', () => {
    renderStyled([createChat({ author: 'bot', messages: ['See [your orders](https://example.com/orders)'] })]);
    const link = screen.getByRole('link', { name: 'your orders' });
    expect(link.getAttribute('href')).toBe('https://example.com/orders');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.style.color).toBe('rgb(18, 52, 86)');
  });

  it('applies the errorMessage colors and border to a failed-reply bubble only', () => {
    renderStyled([
      createChat({ author: 'bot', messages: ['Normal reply'] }),
      createChat({ author: 'bot', messages: ['Something went wrong'], error: 'temporary' }),
    ]);
    // The screen-reader status also announces the message, so look inside the chat log only.
    const log = within(screen.getByRole('log'));
    const errorBubble = log.getByText('Something went wrong');
    expect(errorBubble.style.backgroundColor).toBe('rgb(254, 226, 226)');
    expect(errorBubble.style.color).toBe('rgb(127, 29, 29)');
    expect(errorBubble.style.borderWidth).toBe('2px');
    expect(errorBubble.style.borderColor).toBe('#dc2626');
    expect(log.getByText('Normal reply').getAttribute('style')).toBeNull();
  });

  it('uses the dark-mode error colors in dark mode', () => {
    renderStyled([createChat({ author: 'bot', messages: ['Something went wrong'], error: 'network' })], true);
    const errorBubble = within(screen.getByRole('log')).getByText('Something went wrong');
    expect(errorBubble.style.backgroundColor).toBe('rgb(69, 10, 10)');
    expect(errorBubble.style.borderColor).toBe('#f87171');
  });
});

describe('ChatWindow docked navigation of chat links', () => {
  const linkChat = (): Chat[] => [createChat({ author: 'bot', messages: ['See [your orders](https://example.com/orders)'] })];
  const renderNav = (
    mode: DockedNavigationMode,
    onNavigate?: WidgetConfig['callbacks']['onNavigate'],
    linkOverrides: Record<string, unknown> = {},
  ): HTMLElement => {
    const config = createWidgetConfig(
      { ...DEFAULT_CUSTOMIZATIONS, chatbot: { ...DEFAULT_CUSTOMIZATIONS.chatbot, links: linkOverrides } },
      { callbacks: { onNavigate } },
    );
    render(
      <WidgetDataContext.Provider value={{ widgetConfig: config, widgetClient, darkMode: false, locale: 'en' }}>
        <IntlProvider messages={messages} locale='en' defaultLocale='en'>
          <DockedNavigationProvider mode={mode}>
            <ChatWindow
              isWaiting={false}
              chats={linkChat()}
              latestMessage=''
              suggestions={[]}
              showAllSuggestions={false}
              setShowAllSuggestions={jest.fn()}
              sendMessage={jest.fn()}
              wishlistPids={[]}
              setIsInWishlist={jest.fn()}
              pwPrefix='test'
            />
          </DockedNavigationProvider>
        </IntlProvider>
      </WidgetDataContext.Provider>,
    );
    return screen.getByRole('link', { name: 'your orders' });
  };

  it('claims a chat-link click for a handler that returns true', () => {
    const onNavigate = jest.fn(() => true);
    const link = renderNav('callback', onNavigate);
    expect(fireEvent.click(link)).toBe(false);
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith(expect.objectContaining({ source: 'chat-link', url: 'https://example.com/orders' }));
  });

  it('lets the link behave as usual when the handler returns nothing', () => {
    const link = renderNav('callback', jest.fn());
    expect(fireEvent.click(link)).toBe(true);
  });

  it('does not call the handler for a ctrl-click', () => {
    const onNavigate = jest.fn(() => true);
    const link = renderNav('callback', onNavigate);
    expect(fireEvent.click(link, { ctrlKey: true })).toBe(true);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('does not call the handler for a link that opens in a new tab', () => {
    const onNavigate = jest.fn(() => true);
    const link = renderNav('callback', onNavigate, { openInNewTab: true });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(fireEvent.click(link)).toBe(true);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('never calls the handler in reload mode', () => {
    const onNavigate = jest.fn(() => true);
    const link = renderNav('reload', onNavigate);
    fireEvent.click(link);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('forces a new tab in newtab mode even when links.openInNewTab is false', () => {
    expect(renderNav('newtab', undefined, { openInNewTab: false }).getAttribute('target')).toBe('_blank');
  });

  it('keeps the configured target outside newtab mode', () => {
    expect(renderNav('reload', undefined, { openInNewTab: false }).getAttribute('target')).toBeNull();
  });
});

describe('ChatWindow scroll position across page loads', () => {
  const chats = [createChat({ author: 'user', messages: ['first query'] }), createChat({ author: 'bot', messages: ['bot reply'] })];
  const renderWithScroll = (props: { initialScrollTop?: number; onScrollTopChange?: (top: number) => void }): HTMLDivElement => {
    render(
      <WidgetDataContext.Provider value={{ widgetConfig, widgetClient, darkMode: false, locale: 'en' }}>
        <IntlProvider messages={messages} locale='en' defaultLocale='en'>
          <ChatWindow
            isWaiting={false}
            chats={chats}
            latestMessage=''
            suggestions={[]}
            showAllSuggestions={false}
            setShowAllSuggestions={jest.fn()}
            sendMessage={jest.fn()}
            wishlistPids={[]}
            setIsInWishlist={jest.fn()}
            pwPrefix='test'
            {...props}
          />
        </IntlProvider>
      </WidgetDataContext.Provider>,
    );
    return screen.getByRole('log') as HTMLDivElement;
  };

  afterEach(() => {
    delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
    jest.useRealTimers();
  });

  it('puts the list back where the shopper left it instead of jumping to the bottom', () => {
    // A pane with more content than fits, from the first render on, so the default jump to the bottom is observable.
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 1000 });
    expect(renderWithScroll({ initialScrollTop: 120 }).scrollTop).toBe(120);
  });

  it('still follows new content to the bottom when there is nothing to restore', () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 1000 });
    expect(renderWithScroll({}).scrollTop).toBe(1000);
  });

  it('reports the scroll position once the shopper stops scrolling, not on every step', () => {
    jest.useFakeTimers();
    const onScrollTopChange = jest.fn();
    const log = renderWithScroll({ onScrollTopChange });
    fireEvent.scroll(log, { target: { scrollTop: 30 } });
    fireEvent.scroll(log, { target: { scrollTop: 77 } });
    expect(onScrollTopChange).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(onScrollTopChange).toHaveBeenCalledTimes(1);
    expect(onScrollTopChange).toHaveBeenCalledWith(77);
  });
});
