import type { ViSearchClient } from 'visearch-javascript-sdk';
import { getChatSessionStore, resetChatSessionStore } from './chat-session-registry';
import { ChatSessionStore } from './chat-session-store';
import { NULL_VOICE_BRIDGE } from './voice-bridge';
import { DEFAULT_CUSTOMIZATIONS } from '../../../../official-widgets/ai-search-launcher/default-config';
import { createMockWidgetClient, createWidgetConfig } from '../../../test-utils';
import type { WidgetConfig } from '../../../wigmix-core';
import type { Chat } from '../use-chat';

// Same technique as use-chat.spec.ts: control the SSE call directly.
const mockFetchEventSource = jest.fn();
jest.mock('@microsoft/fetch-event-source', () => ({
  EventStreamContentType: 'text/event-stream',
  fetchEventSource: (...args: any[]): any => mockFetchEventSource(...args),
}));

const fakeClient = (): any => ({});

describe('ChatSessionStore core', () => {
  it('notifies subscribers on change and keeps the snapshot identity otherwise', () => {
    const store = new ChatSessionStore();
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const before = store.getSnapshot();
    store.setState({ isWaiting: true });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).not.toBe(before);
    expect(store.getSnapshot().isWaiting).toBe(true);
    const after = store.getSnapshot();
    store.setState({ isWaiting: true });
    expect(store.getSnapshot()).toBe(after);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.setState({ isWaiting: false });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('supports functional updates', () => {
    const store = new ChatSessionStore();
    store.setState((s) => ({ wishlistPids: [...s.wishlistPids, 'a'] }));
    expect(store.getSnapshot().wishlistPids).toEqual(['a']);
  });
});

describe('getChatSessionStore', () => {
  it('returns the same store for the same client and distinct stores for distinct clients', () => {
    const a = fakeClient();
    const b = fakeClient();
    expect(getChatSessionStore(a)).toBe(getChatSessionStore(a));
    expect(getChatSessionStore(a)).not.toBe(getChatSessionStore(b));
  });
});

describe('ChatSessionStore actions', () => {
  const originalFetch = global.fetch;

  const makeStore = (
    deps: { pid?: string; persistChatEnabled?: boolean; docked?: boolean } = {},
    chatbotOverrides: Partial<NonNullable<WidgetConfig['customizations']['chatbot']>> = {},
    visearchOverrides: Partial<ViSearchClient> = {},
  ): { store: ChatSessionStore; mockVisearchClient: ViSearchClient } => {
    const widgetConfig = createWidgetConfig(
      {
        ...DEFAULT_CUSTOMIZATIONS,
        chatbot: { ...DEFAULT_CUSTOMIZATIONS.chatbot, ...chatbotOverrides },
        ...(deps.docked ? { popup: { ...DEFAULT_CUSTOMIZATIONS.popup, displayMode: 'docked' } as WidgetConfig['customizations']['popup'] } : {}),
      },
      { searchSettings: { attrs_to_get: ['product_url', 'title'] } },
    );
    const { widgetClient, mockVisearchClient } = createMockWidgetClient(widgetConfig, 'wigmix_ai_search_launcher', {
      getUid: jest.fn((cb: (uid: string) => void) => cb('test-uid')),
      getSid: jest.fn((cb: (sid: string) => void) => cb('test-sid')),
      generateUuid: jest.fn((cb: (uuid: string) => void) => cb('test-chat-id')),
      ...visearchOverrides,
    });
    const store = new ChatSessionStore();
    store.configure({
      widgetClient,
      widgetConfig,
      persistChatEnabled: deps.persistChatEnabled ?? false,
      pid: deps.pid,
    });
    return { store, mockVisearchClient };
  };

  const calledParams = (): URLSearchParams => {
    const calledUrl = mockFetchEventSource.mock.calls[mockFetchEventSource.mock.calls.length - 1][0] as string;
    return new URLSearchParams(calledUrl.split('?')[1]);
  };

  beforeEach(() => {
    mockFetchEventSource.mockReset();
    mockFetchEventSource.mockResolvedValue(undefined);
    localStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('open() mints a chat id, opens the session and empties chats', () => {
    const { store, mockVisearchClient } = makeStore();
    store.pushAssistantMessage('old');
    store.open();
    expect(mockVisearchClient.generateUuid).toHaveBeenCalled();
    const state = store.getSnapshot();
    expect(state.chatId).toBe('test-chat-id');
    expect(store.getChatId()).toBe('test-chat-id');
    expect(state.isOpen).toBe(true);
    expect(state.allowUserInput).toBe(true);
    expect(state.chats).toEqual([]);
  });

  it('sendMessage appends a user chat, waits, and calls the chat endpoint once with chat_id and q', () => {
    const { store } = makeStore();
    store.open();
    store.sendMessage('hi');
    const state = store.getSnapshot();
    expect(state.chats).toEqual([expect.objectContaining({ author: 'user', messages: ['hi'] })]);
    expect(state.isWaiting).toBe(true);
    expect(mockFetchEventSource).toHaveBeenCalledTimes(1);
    const params = calledParams();
    expect(params.get('chat_id')).toBe('test-chat-id');
    expect(params.get('q')).toBe('hi');
    expect(params.has('pid')).toBe(false);
  });

  it('a per-message pid is sent as pid and is never drawn as an image', () => {
    const { store } = makeStore();
    store.open();
    store.sendMessage('hi', { pid: 'p9' });
    expect(calledParams().get('pid')).toBe('p9');
    expect(store.getSnapshot().chats[0]?.image).toBeUndefined();
  });

  it('sends the configured pid when the message carries none, and the per-message pid wins', () => {
    const { store } = makeStore({ pid: 'p1' });
    store.open();
    store.sendMessage('hi');
    expect(calledParams().get('pid')).toBe('p1');
    store.sendMessage('again', { pid: 'p2' });
    expect(calledParams().getAll('pid')).toEqual(['p2']);
  });

  describe('message snapshot (render cache)', () => {
    const CHAT_ID_KEY = 'visenze_shopping_assistant_chat_id_1234';
    const SNAPSHOT_KEY = `${CHAT_ID_KEY}__snapshot`;
    const texts = (store: ChatSessionStore): string[] => store.getSnapshot().chats.map((c) => c.messages[0] ?? '');
    const storeChatId = (timestamp = Date.now()): void => {
      localStorage.setItem(CHAT_ID_KEY, JSON.stringify({ chatId: 'old-chat', timestamp }));
    };
    const storeSnapshot = (chatId = 'old-chat', scrollTop?: number): void => {
      if (scrollTop !== undefined) {
        sessionStorage.setItem(`${SNAPSHOT_KEY}__scroll`, JSON.stringify({ chatId, scrollTop }));
      }
      sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify({
        chatId,
        chats: [{ chatId, requestId: 'req-1', author: 'bot', messages: ['cached'], products: [] }],
      }));
    };
    const historyResponse = (messages: unknown[]): unknown => ({
      ok: true,
      json: (): Promise<unknown> => Promise.resolve({ result: { messages } }),
    });
    const flush = (): Promise<unknown> => new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    beforeEach(() => sessionStorage.clear());
    afterEach(() => sessionStorage.clear());

    it('paints the cached chats before the history arrives, then replaces them with the fetched history', async () => {
      storeChatId();
      storeSnapshot('old-chat', 120);
      let resolveFetch: (value: unknown) => void = () => {};
      global.fetch = jest.fn(() => new Promise((resolve) => {
        resolveFetch = resolve;
      })) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });

      store.restoreIfStored();
      expect(texts(store)).toEqual(['cached']);
      expect(store.getSnapshot().hasStartedChat).toBe(true);
      expect(store.getRestoredScrollTop()).toBe(120);

      resolveFetch(historyResponse([
        { reqid: 'req-1', type: 'human', message: 'hi' },
        { reqid: 'req-1', type: 'ai', message: 'fetched' },
      ]));
      await flush();
      expect(texts(store)).toEqual(['hi', 'fetched']);
    });

    it('drops the cached chats when the backend has no history to resume', async () => {
      storeChatId();
      storeSnapshot();
      global.fetch = jest.fn().mockResolvedValue(historyResponse([])) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.restoreIfStored();
      await flush();
      expect(texts(store)).toEqual([]);
      expect(store.getSnapshot().hasStartedChat).toBe(false);
      expect(sessionStorage.getItem(SNAPSHOT_KEY)).toBeNull();
    });

    it('drops the cached chats when the history fetch fails', async () => {
      const error = jest.spyOn(console, 'error').mockImplementation(() => {});
      storeChatId();
      storeSnapshot();
      global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.restoreIfStored();
      await flush();
      expect(texts(store)).toEqual([]);
      error.mockRestore();
    });

    it('does not show a snapshot that belongs to a different chat id', () => {
      storeChatId();
      storeSnapshot('another-chat');
      global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.restoreIfStored();
      expect(texts(store)).toEqual([]);
    });

    it('shows no snapshot when the stored chat id has expired', () => {
      storeChatId(Date.now() - 31 * 60 * 1000);
      storeSnapshot();
      global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.restoreIfStored();
      expect(texts(store)).toEqual([]);
    });

    it('neither reads nor writes a snapshot when persistChatEnabled is off', () => {
      storeChatId();
      storeSnapshot();
      global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: false, docked: true }, { persistChatEnabled: false });
      store.restoreIfStored();
      store.open();
      store.pushAssistantMessage('hello');
      expect(texts(store)).toEqual(['hello']);
      expect(JSON.parse(sessionStorage.getItem(SNAPSHOT_KEY) || '{}').chats[0].messages).toEqual(['cached']);
    });

    it('writes the snapshot as chats are committed', () => {
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.open();
      store.pushAssistantMessage('hello');
      const saved = JSON.parse(sessionStorage.getItem(SNAPSHOT_KEY) || '{}');
      expect(saved.chatId).toBe('test-chat-id');
      expect(saved.chats.map((c: Chat) => c.messages[0])).toEqual(['hello']);
    });

    const SCROLL_KEY = `${SNAPSHOT_KEY}__scroll`;

    it('records the scroll position under its own key without rewriting the chats', () => {
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.open();
      store.pushAssistantMessage('hello');
      const chatsBefore = sessionStorage.getItem(SNAPSHOT_KEY);
      store.saveScrollTop(77);
      expect(sessionStorage.getItem(SNAPSHOT_KEY)).toBe(chatsBefore);
      expect(JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}')).toEqual({ chatId: 'test-chat-id', scrollTop: 77 });
    });

    it('does not keep a scroll position for a conversation longer than the cache holds', () => {
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.open();
      for (let i = 0; i < 31; i += 1) {
        store.pushAssistantMessage(`m${i}`);
      }
      store.saveScrollTop(500);
      expect(sessionStorage.getItem(SCROLL_KEY)).toBeNull();
      expect(store.getRestoredScrollTop()).toBeUndefined();
    });

    it('writes and reads no render cache when the assistant is not docked', () => {
      storeChatId();
      storeSnapshot('old-chat', 50);
      global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      store.restoreIfStored();
      expect(texts(store)).toEqual([]);
      store.pushAssistantMessage('hello');
      store.saveScrollTop(10);
      expect(JSON.parse(sessionStorage.getItem(SNAPSHOT_KEY) || '{}').chats[0].messages).toEqual(['cached']);
      expect(JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}').scrollTop).toBe(50);
    });

    it('removes the snapshot when a new chat starts', () => {
      const { store } = makeStore({ persistChatEnabled: true, docked: true }, { persistChatEnabled: true });
      store.open();
      store.pushAssistantMessage('hello');
      expect(sessionStorage.getItem(SNAPSHOT_KEY)).not.toBeNull();
      store.newChat();
      expect(sessionStorage.getItem(SNAPSHOT_KEY)).toBeNull();
    });
  });

  it('restoreIfStored() is idempotent: two calls trigger one history fetch', async () => {
    localStorage.setItem('visenze_shopping_assistant_chat_id_1234', JSON.stringify({ chatId: 'old-chat', timestamp: Date.now() }));
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: (): Promise<unknown> => Promise.resolve({ result: { messages: [] } }),
    } as unknown as Response);
    global.fetch = fetchMock;
    const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
    store.restoreIfStored();
    store.restoreIfStored();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // Reads a store's configured deps so a test can re-point another store at them, as a later
  // hook's configure() would.
  const depsOf = (store: ChatSessionStore): Parameters<ChatSessionStore['configure']>[0] => (
    (store as unknown as { configuredDeps: Parameters<ChatSessionStore['configure']>[0] }).configuredDeps
  );

  it('restoreIfStored() does not latch while persistence is off, so a later call with persistence on still restores', async () => {
    localStorage.setItem('visenze_shopping_assistant_chat_id_1234', JSON.stringify({ chatId: 'old-chat', timestamp: Date.now() }));
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: (): Promise<unknown> => Promise.resolve({ result: { messages: [] } }),
    } as unknown as Response);
    global.fetch = fetchMock;
    const { store } = makeStore({ persistChatEnabled: false }, { persistChatEnabled: true });
    store.restoreIfStored();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.getChatId()).toBe('');
    store.configure(depsOf(makeStore({ persistChatEnabled: true }, { persistChatEnabled: true }).store));
    store.restoreIfStored();
    expect(store.getChatId()).toBe('old-chat');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await Promise.resolve();
  });

  it('restoreIfStored() before configure() is a no-op that does not latch', () => {
    localStorage.setItem('visenze_shopping_assistant_chat_id_1234', JSON.stringify({ chatId: 'old-chat', timestamp: Date.now() }));
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: (): Promise<unknown> => Promise.resolve({ result: { messages: [] } }),
    } as unknown as Response);
    const unconfigured = new ChatSessionStore();
    expect(() => unconfigured.restoreIfStored()).not.toThrow();
    unconfigured.configure(depsOf(makeStore({ persistChatEnabled: true }, { persistChatEnabled: true }).store));
    unconfigured.restoreIfStored();
    expect(unconfigured.getChatId()).toBe('old-chat');
  });

  it('keeps a message sent while the history fetch is pending, with the restored history before it', async () => {
    localStorage.setItem('visenze_shopping_assistant_chat_id_1234', JSON.stringify({ chatId: 'old-chat', timestamp: Date.now() }));
    let resolveFetch: (value: unknown) => void = () => {};
    global.fetch = jest.fn(() => new Promise((resolve) => {
      resolveFetch = resolve;
    })) as unknown as typeof fetch;
    const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
    store.restoreIfStored();
    expect(store.getChatId()).toBe('old-chat');
    store.sendMessage('new message');
    resolveFetch({
      ok: true,
      json: (): Promise<unknown> => Promise.resolve({
        result: {
          messages: [
            { reqid: 'req-1', type: 'human', message: 'find me a dress' },
            { reqid: 'req-1', type: 'ai', message: 'Sure, here you go!' },
          ],
        },
      }),
    });
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(store.getSnapshot().chats).toEqual([
      expect.objectContaining({ author: 'user', messages: ['find me a dress'] }),
      expect.objectContaining({ author: 'bot', messages: ['Sure, here you go!'] }),
      expect.objectContaining({ author: 'user', messages: ['new message'] }),
    ]);
  });

  it('resetChatSessionStore() aborts the in-flight stream and the client then gets a new, empty store', () => {
    let signal: AbortSignal | undefined;
    mockFetchEventSource.mockImplementation((_url: string, options: { signal: AbortSignal }) => {
      signal = options.signal;
      return new Promise(() => {});
    });
    const { store: configured } = makeStore();
    const widgetClient = depsOf(configured).widgetClient;
    const store = getChatSessionStore(widgetClient);
    store.configure(depsOf(configured));
    const interruptSpeech = jest.fn();
    store.attachVoice({ ...NULL_VOICE_BRIDGE, interruptSpeech });
    store.open();
    store.sendMessage('hi');
    expect(signal?.aborted).toBe(false);
    resetChatSessionStore(widgetClient);
    expect(signal?.aborted).toBe(true);
    expect(interruptSpeech).toHaveBeenCalledTimes(1);
    const fresh = getChatSessionStore(widgetClient);
    expect(fresh).not.toBe(store);
    expect(fresh.getSnapshot().chats).toEqual([]);
    expect(fresh.getChatId()).toBe('');
  });

  it('resetChatSessionStore() is a no-op for a client without a store', () => {
    expect(() => resetChatSessionStore(fakeClient())).not.toThrow();
  });

  describe('after dispose()', () => {
    it('ignores sendMessage, open, newChat and the programmatic openers, and notifies no one', () => {
      const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      store.open();
      const listener = jest.fn();
      store.subscribe(listener);
      mockFetchEventSource.mockClear();
      store.dispose();
      const before = store.getSnapshot();

      store.sendMessage('late');
      store.open();
      store.newChat();
      store.openWithMessage('late');
      store.sendChatMessage('late');
      store.pushAssistantMessage('late');
      store.playGreeting('late');

      expect(mockFetchEventSource).not.toHaveBeenCalled();
      expect(store.getSnapshot()).toBe(before);
      expect(listener).not.toHaveBeenCalled();
    });

    it('does not persist an injected message for the stale chat', () => {
      const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      store.open();
      store.dispose();
      store.pushAssistantMessage('late');
      expect(localStorage.getItem('visenze_shopping_assistant_chat_id_1234__injected')).toBeNull();
    });

    it('does not start a history restore', () => {
      localStorage.setItem('visenze_shopping_assistant_chat_id_1234', JSON.stringify({ chatId: 'old-chat', timestamp: Date.now() }));
      global.fetch = jest.fn();
      const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      store.dispose();
      store.restoreIfStored();
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  it('close() aborts the in-flight stream and keeps chats', () => {
    let signal: AbortSignal | undefined;
    mockFetchEventSource.mockImplementation((_url: string, options: { signal: AbortSignal }) => {
      signal = options.signal;
      return new Promise(() => {});
    });
    const { store } = makeStore();
    store.open();
    store.sendMessage('hi');
    expect(signal?.aborted).toBe(false);
    store.close();
    expect(signal?.aborted).toBe(true);
    expect(store.getSnapshot().isOpen).toBe(false);
    expect(store.getSnapshot().chats).toEqual([expect.objectContaining({ author: 'user', messages: ['hi'] })]);
  });

  it('hide() hides the surface without aborting the stream, interrupting speech or clearing chats', () => {
    let signal: AbortSignal | undefined;
    mockFetchEventSource.mockImplementation((_url: string, options: { signal: AbortSignal }) => {
      signal = options.signal;
      return new Promise(() => {});
    });
    const { store } = makeStore();
    const interruptSpeech = jest.fn();
    store.attachVoice({ ...NULL_VOICE_BRIDGE, interruptSpeech });
    store.open();
    store.sendMessage('hi');
    store.hide();
    expect(signal?.aborted).toBe(false);
    expect(interruptSpeech).not.toHaveBeenCalled();
    expect(store.getSnapshot().isOpen).toBe(false);
    expect(store.getSnapshot().chats).toEqual([expect.objectContaining({ author: 'user', messages: ['hi'] })]);
    store.reopen();
    expect(store.getSnapshot().isOpen).toBe(true);
  });

  it('openWithMessage() on a fresh store opens a session showing only the assistant message with nextSteps', () => {
    const { store } = makeStore();
    store.openWithMessage('Hello there', ['One', 'Two']);
    const state = store.getSnapshot();
    expect(state.isOpen).toBe(true);
    expect(store.getChatId()).toBe('test-chat-id');
    expect(state.chats).toEqual([expect.objectContaining({ author: 'bot', messages: ['Hello there'] })]);
    expect(state.suggestions).toEqual(['One', 'Two']);
  });

  it('openWithMessage() appends to an existing conversation by default', () => {
    const { store } = makeStore();
    store.open();
    store.sendMessage('hi');
    store.close();
    store.openWithMessage('Welcome back', ['Next']);
    const state = store.getSnapshot();
    expect(state.isOpen).toBe(true);
    expect(state.chats).toEqual([
      expect.objectContaining({ author: 'user', messages: ['hi'] }),
      expect.objectContaining({ author: 'bot', messages: ['Welcome back'] }),
    ]);
  });

  it('openWithMessage() with { newChat: true } clears prior chats', () => {
    const ids = ['old-id', 'new-chat-id'];
    const { store } = makeStore({}, {}, { generateUuid: jest.fn((cb: (uuid: string) => void) => cb(ids.shift() ?? 'x')) });
    store.open();
    store.sendMessage('hi');
    const staleId = store.getChatId();
    store.openWithMessage('Fresh start', ['Go'], { newChat: true });
    expect(store.getSnapshot().chats).toEqual([expect.objectContaining({ author: 'bot', messages: ['Fresh start'] })]);
    expect(store.getSnapshot().suggestions).toEqual(['Go']);
    expect(store.getChatId()).toBe('new-chat-id');
    expect(store.getChatId()).not.toBe(staleId);
  });

  it('sendChatMessage() on a fresh store opens it and sends the message with a chat id', () => {
    const { store } = makeStore();
    store.sendChatMessage('find shoes');
    expect(store.getSnapshot().isOpen).toBe(true);
    expect(mockFetchEventSource).toHaveBeenCalledTimes(1);
    const params = calledParams();
    expect(params.get('q')).toBe('find shoes');
    expect(params.get('chat_id')).toBe('test-chat-id');
  });

  it('sendChatMessage() with a pid sends pid and draws no image', () => {
    const { store } = makeStore();
    store.sendChatMessage('tell me more', { pid: 'p2' });
    expect(calledParams().get('pid')).toBe('p2');
    expect(store.getSnapshot().chats[0]?.image).toBeUndefined();
  });

  describe('reference product card', () => {
    const product = { title: 'Brown Winter Coat', imageUrl: 'https://example.com/coat.jpg' };
    const PRODUCT_REFS_KEY = 'visenze_shopping_assistant_chat_id_1234__productrefs';

    it('keeps the product on the user chat, still sends only the pid, and draws no image', () => {
      const { store } = makeStore();
      store.sendChatMessage('Tell me about this coat', { pid: 'p2', product });
      expect(calledParams().get('pid')).toBe('p2');
      expect(calledParams().toString()).not.toContain('Winter');
      const chat = store.getSnapshot().chats[0];
      expect(chat.productReference).toEqual(product);
      expect(chat.image).toBeUndefined();
    });

    it('leaves messages without product details exactly as before', () => {
      const { store } = makeStore();
      store.sendChatMessage('tell me more', { pid: 'p2' });
      store.sendChatMessage('hello');
      store.getSnapshot().chats.forEach((chat) => expect(chat).not.toHaveProperty('productReference'));
    });

    it('ignores a malformed product and keeps only usable fields', () => {
      const { store } = makeStore();
      store.sendChatMessage('a', { pid: 'p1', product: { title: '   ' } as never });
      store.sendChatMessage('b', { pid: 'p1', product: 'nope' as never });
      store.sendChatMessage('c', { pid: 'p1', product: { title: 'Coat', imageUrl: 42 as never } });
      const chats = store.getSnapshot().chats;
      expect(chats[0]).not.toHaveProperty('productReference');
      expect(chats[1]).not.toHaveProperty('productReference');
      expect(chats[2].productReference).toEqual({ title: 'Coat' });
    });

    it('stores the product under the reply request id and puts it back on the restored user message', async () => {
      // The module mock above has no EventStreamContentType, so skip onopen and emit the reqid event directly.
      mockFetchEventSource.mockImplementation(async (_url: string, options: { onmessage: (e: { event: string; data: string }) => void }) => {
        options.onmessage({ event: 'reqid', data: JSON.stringify({ value: 'req-1' }) });
      });
      const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      store.sendChatMessage('Tell me about this coat', { pid: 'p2', product });
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      expect(JSON.parse(localStorage.getItem(PRODUCT_REFS_KEY) as string)).toEqual({ chatId: 'test-chat-id', references: { 'req-1': product } });

      global.fetch = jest.fn(() => Promise.resolve({
        ok: true,
        json: (): Promise<unknown> => Promise.resolve({
          result: {
            messages: [
              { reqid: 'req-1', type: 'human', message: 'Tell me about this coat' },
              { reqid: 'req-1', type: 'ai', message: 'Nice coat!' },
              { reqid: 'req-2', type: 'human', message: 'anything else' },
            ],
          },
        }),
      })) as unknown as typeof fetch;
      localStorage.setItem('visenze_shopping_assistant_chat_id_1234', JSON.stringify({ chatId: 'test-chat-id', timestamp: Date.now() }));
      const { store: reloaded } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      reloaded.restoreIfStored();
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      const chats = reloaded.getSnapshot().chats;
      expect(chats[0]).toEqual(expect.objectContaining({ author: 'user', productReference: product }));
      expect(chats[2]).toEqual(expect.objectContaining({ author: 'user', messages: ['anything else'] }));
      expect(chats[2]).not.toHaveProperty('productReference');
    });

    it('drops the stored cards when a new chat starts', async () => {
      localStorage.setItem(PRODUCT_REFS_KEY, JSON.stringify({ chatId: 'x', references: { r: product } }));
      const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      store.newChat();
      expect(localStorage.getItem(PRODUCT_REFS_KEY)).toBeNull();
    });
  });

  describe('with a history restore pending', () => {
    const STORAGE_KEY = 'visenze_shopping_assistant_chat_id_1234';
    const historyResponse = (messages: unknown[]): Response => ({
      ok: true,
      json: (): Promise<unknown> => Promise.resolve({ result: { messages } }),
    } as unknown as Response);
    const history = [
      { reqid: 'req-1', type: 'human', message: 'old question' },
      { reqid: 'req-1', type: 'ai', message: 'old answer' },
    ];
    const flush = (): Promise<void> => new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    const setup = (): { store: ChatSessionStore; settle: (value: unknown) => void; fail: () => void } => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ chatId: 'old-chat', timestamp: Date.now() }));
      let resolveFetch: (value: unknown) => void = () => {};
      let rejectFetch: (reason: unknown) => void = () => {};
      global.fetch = jest.fn(() => new Promise((resolve, reject) => {
        resolveFetch = resolve;
        rejectFetch = reject;
      })) as unknown as typeof fetch;
      const { store } = makeStore({ persistChatEnabled: true }, { persistChatEnabled: true });
      store.restoreIfStored();
      return { store, settle: (value) => resolveFetch(value), fail: () => rejectFetch(new Error('boom')) };
    };

    it('a restore superseded by newChat() does not leak its last request id into the new chat\'s injected messages', async () => {
      const { store, settle } = setup();
      store.newChat();
      settle(historyResponse(history));
      await flush();
      store.pushAssistantMessage('Hello again');
      const stored = JSON.parse(localStorage.getItem('visenze_shopping_assistant_chat_id_1234__injected') ?? 'null');
      expect(stored?.messages?.[0]?.afterRequestId ?? '').toBe('');
    });

    it('anchors a message injected after a completed restore to the last restored request id', async () => {
      const { store, settle } = setup();
      settle(historyResponse(history));
      await flush();
      store.pushAssistantMessage('After restore');
      const stored = JSON.parse(localStorage.getItem('visenze_shopping_assistant_chat_id_1234__injected') ?? 'null');
      expect(stored?.messages?.[0]?.afterRequestId).toBe('req-1');
    });

    it('anchors later injected messages to the restored history even when one was injected while the fetch was pending', async () => {
      const { store, settle } = setup();
      store.pushAssistantMessage('During fetch');
      settle(historyResponse(history));
      await flush();
      store.pushAssistantMessage('After restore');
      const stored = JSON.parse(localStorage.getItem('visenze_shopping_assistant_chat_id_1234__injected') ?? 'null');
      expect(stored.messages.map((m: { afterRequestId: string }) => m.afterRequestId)).toEqual(['', 'req-1']);
    });

    it('newChat openWithMessage discards the stale history when the fetch resolves with history', async () => {
      const { store, settle } = setup();
      store.openWithMessage('Fresh', ['Go'], { newChat: true });
      settle(historyResponse(history));
      await flush();
      expect(store.getSnapshot().chats).toEqual([expect.objectContaining({ author: 'bot', messages: ['Fresh'] })]);
      expect(store.getSnapshot().suggestions).toEqual(['Go']);
      expect(store.getChatId()).toBe('test-chat-id');
    });

    it.each([['empty', false], ['rejected', true]])('keeps the new chat id when the stale fetch is %s', async (_label, rejects) => {
      const { store, settle, fail } = setup();
      store.openWithMessage('Fresh', [], { newChat: true });
      if (rejects) {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        fail();
      } else {
        settle(historyResponse([]));
      }
      await flush();
      expect(store.getChatId()).toBe('test-chat-id');
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null').chatId).toBe('test-chat-id');
      store.sendMessage('next');
      expect(calledParams().get('chat_id')).toBe('test-chat-id');
      expect(store.getSnapshot().isWaiting).toBe(true);
    });

    it('default openWithMessage keeps the restored history in front of the new message', async () => {
      const { store, settle } = setup();
      store.openWithMessage('Welcome', ['Go']);
      settle(historyResponse(history));
      await flush();
      expect(store.getChatId()).toBe('old-chat');
      expect(store.getSnapshot().chats).toEqual([
        expect.objectContaining({ author: 'user', messages: ['old question'] }),
        expect.objectContaining({ author: 'bot', messages: ['old answer'] }),
        expect.objectContaining({ author: 'bot', messages: ['Welcome'] }),
      ]);
    });

    it('sendChatMessage keeps the restored history in front of the sent message', async () => {
      const { store, settle } = setup();
      store.sendChatMessage('hello');
      settle(historyResponse(history));
      await flush();
      expect(calledParams().get('chat_id')).toBe('old-chat');
      expect(store.getSnapshot().chats).toEqual([
        expect.objectContaining({ author: 'user', messages: ['old question'] }),
        expect.objectContaining({ author: 'bot', messages: ['old answer'] }),
        expect.objectContaining({ author: 'user', messages: ['hello'] }),
      ]);
    });

    type StreamOptions = { onmessage: (ev: { event: string; data: string }) => void; onclose: () => void };
    // Keeps the SSE open until the test drives it, so the restore can settle mid-reply.
    const holdStream = (): { stream: () => StreamOptions } => {
      let captured: StreamOptions | null = null;
      mockFetchEventSource.mockImplementation((_url: string, options: StreamOptions) => {
        captured = options;
        return new Promise(() => {});
      });
      return { stream: (): StreamOptions => captured as unknown as StreamOptions };
    };

    it('a send made while the restore is pending keeps its waiting flags when the history arrives', async () => {
      const { stream } = holdStream();
      const { store, settle } = setup();
      store.sendChatMessage('hello');
      settle(historyResponse(history));
      await flush();
      expect(store.getSnapshot()).toEqual(expect.objectContaining({ isWaiting: true, allowUserInput: false }));
      expect(store.getSnapshot().chats.map((c) => c.messages[0])).toEqual(['old question', 'old answer', 'hello']);
      stream().onmessage({ event: 'chat_token', data: JSON.stringify({ value: 'Hi there' }) });
      expect(store.getSnapshot()).toEqual(expect.objectContaining({ isWaiting: false, allowUserInput: false }));
      stream().onclose();
      expect(store.getSnapshot().allowUserInput).toBe(true);
    });

    it.each([['empty', false], ['rejected', true]])('a send made while the restore is pending keeps its waiting flags when the fetch is %s', async (_label, rejects) => {
      holdStream();
      const { store, settle, fail } = setup();
      store.sendChatMessage('hello');
      if (rejects) {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        fail();
      } else {
        settle(historyResponse([]));
      }
      await flush();
      expect(store.getSnapshot()).toEqual(expect.objectContaining({ isWaiting: true, allowUserInput: false }));
    });

    it.each([['with history', true], ['empty', false]])('with no send meanwhile, the restore still clears the waiting flags (%s)', async (_label, hasHistory) => {
      const { store, settle } = setup();
      expect(store.getSnapshot()).toEqual(expect.objectContaining({ isWaiting: true, allowUserInput: false }));
      settle(historyResponse(hasHistory ? history : []));
      await flush();
      expect(store.getSnapshot()).toEqual(expect.objectContaining({ isWaiting: false, allowUserInput: true }));
    });
  });
});

describe('ChatSessionStore analytics entry', () => {
  const makeStore = (): { store: ChatSessionStore; widgetClient: ReturnType<typeof createMockWidgetClient>['widgetClient'] } => {
    const widgetConfig = createWidgetConfig(DEFAULT_CUSTOMIZATIONS, { searchSettings: { attrs_to_get: ['product_url', 'title'] } });
    const { widgetClient } = createMockWidgetClient(widgetConfig, 'wigmix_ai_assistant', {
      getUid: jest.fn((cb: (uid: string) => void) => cb('test-uid')),
      getSid: jest.fn((cb: (sid: string) => void) => cb('test-sid')),
      generateUuid: jest.fn((cb: (uuid: string) => void) => cb('test-chat-id')),
    });
    widgetClient.sendEvent = jest.fn();
    widgetClient.setLastTrackingMeta = jest.fn();
    const store = new ChatSessionStore();
    store.configure({ widgetClient, widgetConfig, persistChatEnabled: false });
    return { store, widgetClient };
  };

  // Streams one reply that recommends one product, so commitResponse fires RESULT_LOAD.
  const streamReplyWithProduct = (): void => {
    mockFetchEventSource.mockImplementation(async (_url: string, options: { onmessage: (ev: { event: string; data: string }) => void; onclose: () => void }) => {
      options.onmessage({ event: 'reqid', data: JSON.stringify({ value: 'req-1' }) });
      options.onmessage({ event: 'product', data: JSON.stringify({ product_id: 'p1', main_image_url: 'https://example.com/p1.jpg', data: {} }) });
      options.onmessage({ event: 'chat_token', data: JSON.stringify({ value: 'Try this [[p1]]' }) });
      options.onclose();
    });
  };

  beforeEach(() => {
    mockFetchEventSource.mockReset();
    localStorage.clear();
  });

  it('adds the active entry to the RESULT_LOAD metadata', async () => {
    streamReplyWithProduct();
    const { store, widgetClient } = makeStore();
    store.setActiveEntry('prompt-box');
    store.open();
    await store.sendMessage('shoes');
    const expected = { queryId: 'req-1', cat: 'Result', entry: 'prompt-box' };
    expect(widgetClient.sendEvent).toHaveBeenCalledWith('result_load', expected);
    expect(widgetClient.setLastTrackingMeta).toHaveBeenCalledWith(expected);
  });

  it('adds no entry key when no entry was set', async () => {
    streamReplyWithProduct();
    const { store, widgetClient } = makeStore();
    store.open();
    await store.sendMessage('shoes');
    expect(widgetClient.sendEvent).toHaveBeenCalledWith('result_load', { queryId: 'req-1', cat: 'Result' });
    expect((widgetClient.sendEvent as jest.Mock).mock.calls[0][1]).not.toHaveProperty('entry');
  });
});

describe('ChatSessionStore failed replies', () => {
  type StreamOptions = {
    onopen: (response: unknown) => Promise<void>;
    onmessage: (ev: { event: string; data: string }) => void;
    onclose: () => void;
  };
  type ErrorMessageConfig = NonNullable<NonNullable<WidgetConfig['customizations']['chatbot']>['errorMessage']>;

  const makeStore = (
    errorMessage?: ErrorMessageConfig,
    { locale, text }: { locale?: string; text?: Record<string, Record<string, string>> } = {},
  ): ChatSessionStore => {
    const widgetConfig = createWidgetConfig(
      {
        ...DEFAULT_CUSTOMIZATIONS,
        chatbot: { ...DEFAULT_CUSTOMIZATIONS.chatbot, errorMessage },
        ...(text ? { localization: { defaultLocale: 'en', defaultCurrency: 'USD', text } } : {}),
      },
      { searchSettings: { attrs_to_get: ['product_url', 'title'] } },
    );
    const { widgetClient } = createMockWidgetClient(widgetConfig, 'wigmix_shopping_assistant', {
      getUid: jest.fn((cb: (uid: string) => void) => cb('test-uid')),
      getSid: jest.fn((cb: (sid: string) => void) => cb('test-sid')),
      generateUuid: jest.fn((cb: (uuid: string) => void) => cb('test-chat-id')),
    });
    const store = new ChatSessionStore();
    store.configure({ widgetClient, widgetConfig, persistChatEnabled: false, locale });
    return store;
  };

  const response = (status: number, contentType: string): unknown => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string): string | null => (name.toLowerCase() === 'content-type' ? contentType : null) },
  });

  // Each mimics fetchEventSource: whatever a callback throws rejects the call.
  const streamErrorEvent = (): void => {
    mockFetchEventSource.mockImplementation(async (_url: string, options: StreamOptions) => {
      await options.onopen(response(200, 'text/event-stream'));
      options.onmessage({ event: 'reqid', data: JSON.stringify({ value: 'req-1' }) });
      options.onmessage({ event: 'chat_token', data: JSON.stringify({ value: 'Partial reply' }) });
      options.onmessage({ event: 'error', data: '{}' });
    });
  };
  const respondWith = (status: number, contentType: string): void => {
    mockFetchEventSource.mockImplementation(async (_url: string, options: StreamOptions) => {
      await options.onopen(response(status, contentType));
    });
  };
  const failConnection = (): void => {
    mockFetchEventSource.mockRejectedValue(new TypeError('Failed to fetch'));
  };

  const lastChat = (store: ChatSessionStore): Chat | undefined => store.getSnapshot().chats.at(-1);

  beforeEach(() => {
    mockFetchEventSource.mockReset();
    localStorage.clear();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ['an error event', streamErrorEvent, 'temporary', 'The system encountered a temporary error.'],
    ['a 500 response', (): void => respondWith(500, 'application/json'), 'temporary', 'The system encountered a temporary error.'],
    ['a 400 response', (): void => respondWith(400, 'application/json'), 'invalidMessage', 'It appears that an invalid message has been sent.'],
    ['a connection failure', failConnection, 'network', 'We couldn\'t connect right now.'],
  ])('shows the matching message after %s and re-enables input', async (_label, arrange, kind, textStart) => {
    arrange();
    const store = makeStore();
    store.open();
    await store.sendMessage('hi');
    expect(lastChat(store)).toEqual(expect.objectContaining({ author: 'bot', error: kind }));
    expect(lastChat(store)?.messages[0]).toMatch(new RegExp(`^${textStart.replace(/[.']/g, '\\$&')}`));
    const state = store.getSnapshot();
    expect(state.isWaiting).toBe(false);
    expect(state.allowUserInput).toBe(true);
    expect(state.chats.filter((chat) => chat.author === 'bot')).toHaveLength(1);
  });

  it('shows nothing when errorMessage is disabled', async () => {
    streamErrorEvent();
    const store = makeStore({ enabled: false });
    store.open();
    await store.sendMessage('hi');
    expect(lastChat(store)?.author).toBe('user');
    expect(store.getSnapshot().allowUserInput).toBe(true);
  });

  it('skips only the connection-failure message when showOnNetworkError is off', async () => {
    failConnection();
    const networkStore = makeStore({ showOnNetworkError: false });
    networkStore.open();
    await networkStore.sendMessage('hi');
    expect(lastChat(networkStore)?.author).toBe('user');

    respondWith(400, 'application/json');
    const rejectedStore = makeStore({ showOnNetworkError: false });
    rejectedStore.open();
    await rejectedStore.sendMessage('hi');
    expect(lastChat(rejectedStore)?.error).toBe('invalidMessage');
  });

  it('uses the widget locale and any localization.text override', async () => {
    respondWith(400, 'application/json');
    const spanish = makeStore(undefined, { locale: 'es' });
    spanish.open();
    await spanish.sendMessage('hola');
    expect(lastChat(spanish)?.messages[0]).toMatch(/^Parece que se envió un mensaje no válido/);

    failConnection();
    const custom = makeStore(undefined, { text: { en: { chatNetworkError: 'Offline, try again.' } } });
    custom.open();
    await custom.sendMessage('hi');
    expect(lastChat(custom)?.messages[0]).toBe('Offline, try again.');
  });

  it('shows no bubble for a case whose text is overridden to empty', async () => {
    failConnection();
    const store = makeStore(undefined, { text: { en: { chatNetworkError: '' } } });
    store.open();
    await store.sendMessage('hi');
    expect(lastChat(store)?.author).toBe('user');
    expect(store.getSnapshot().allowUserInput).toBe(true);
  });

  it('shows nothing when the request is superseded by a newer message', async () => {
    let rejectFirst: ((err: unknown) => void) | undefined;
    mockFetchEventSource.mockImplementationOnce((_url: string, options: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      rejectFirst = reject;
      options.signal.addEventListener('abort', () => reject(new Error('aborted')));
    }));
    mockFetchEventSource.mockImplementationOnce(() => new Promise(() => {}));
    const store = makeStore();
    store.open();
    const first = store.sendMessage('first');
    store.sendMessage('second');
    rejectFirst?.(new Error('late failure'));
    await first;
    expect(store.getSnapshot().chats.some((chat) => chat.error)).toBe(false);
  });
});

describe('ChatSessionStore active product id', () => {
  const makeStore = (depsPid?: string): ChatSessionStore => {
    const widgetConfig = createWidgetConfig(DEFAULT_CUSTOMIZATIONS, { searchSettings: { attrs_to_get: ['product_url', 'title'] } });
    const { widgetClient } = createMockWidgetClient(widgetConfig, 'wigmix_ai_assistant', {
      getUid: jest.fn((cb: (uid: string) => void) => cb('test-uid')),
      getSid: jest.fn((cb: (sid: string) => void) => cb('test-sid')),
      generateUuid: jest.fn((cb: (uuid: string) => void) => cb('test-chat-id')),
    });
    const store = new ChatSessionStore();
    store.configure({ widgetClient, widgetConfig, persistChatEnabled: false, pid: depsPid });
    store.open();
    return store;
  };

  const lastPids = (): string[] => {
    const calledUrl = mockFetchEventSource.mock.calls[mockFetchEventSource.mock.calls.length - 1][0] as string;
    return new URLSearchParams(calledUrl.split('?')[1]).getAll('pid');
  };

  beforeEach(() => {
    mockFetchEventSource.mockReset();
    mockFetchEventSource.mockResolvedValue(undefined);
    localStorage.clear();
  });

  it('sends the active entry\'s product id with messages that carry none, and exposes the active entry', () => {
    const store = makeStore();
    store.setActiveEntry('prompt-box', 'p1');
    expect(store.getActiveEntry()).toBe('prompt-box');
    store.sendMessage('follow up');
    expect(lastPids()).toEqual(['p1']);
  });

  it('an entry set without a product id clears the previous one', () => {
    const store = makeStore();
    store.setActiveEntry('prompt-box', 'p1');
    store.setActiveEntry('basic');
    store.sendMessage('hi');
    expect(lastPids()).toEqual([]);
  });

  it('the configured pid option wins over the active product id, and a per-message pid wins over both', () => {
    const store = makeStore('deps-pid');
    store.setActiveEntry('prompt-box', 'p1');
    store.sendMessage('hi');
    expect(lastPids()).toEqual(['deps-pid']);
    store.sendMessage('again', { pid: 'msg-pid' });
    expect(lastPids()).toEqual(['msg-pid']);
    const withoutDeps = makeStore();
    withoutDeps.setActiveEntry('prompt-box', 'p1');
    withoutDeps.sendMessage('third', { pid: 'msg-pid' });
    expect(lastPids()).toEqual(['msg-pid']);
  });
});

describe('ChatSessionStore surface mode and activation', () => {
  const activation = { entryPoint: 'ai' as const, isResumed: true, userMessageBaseline: 2 };

  const makeStore = (): ChatSessionStore => {
    const widgetConfig = createWidgetConfig(DEFAULT_CUSTOMIZATIONS, { searchSettings: { attrs_to_get: ['product_url', 'title'] } });
    const { widgetClient } = createMockWidgetClient(widgetConfig, 'wigmix_ai_assistant', {
      getUid: jest.fn((cb: (uid: string) => void) => cb('test-uid')),
      getSid: jest.fn((cb: (sid: string) => void) => cb('test-sid')),
      generateUuid: jest.fn((cb: (uuid: string) => void) => cb('test-chat-id')),
    });
    const store = new ChatSessionStore();
    store.configure({ widgetClient, widgetConfig, persistChatEnabled: false });
    return store;
  };

  beforeEach(() => {
    mockFetchEventSource.mockReset();
    mockFetchEventSource.mockResolvedValue(undefined);
    localStorage.clear();
  });

  it('starts in drawer mode with no activation', () => {
    const state = new ChatSessionStore().getSnapshot();
    expect(state.surfaceMode).toBe('drawer');
    expect(state.activation).toBeNull();
  });

  it('setSurfaceMode() switches the mode, and switching to drawer clears the activation', () => {
    const store = makeStore();
    store.openSurface({ mode: 'fullscreen', activation });
    store.setSurfaceMode('fullscreen');
    expect(store.getSnapshot()).toEqual(expect.objectContaining({ surfaceMode: 'fullscreen', activation }));
    store.setSurfaceMode('drawer');
    expect(store.getSnapshot()).toEqual(expect.objectContaining({ surfaceMode: 'drawer', activation: null }));
  });

  it('openSurface() sets the mode and activation without opening the session or minting a chat id', () => {
    const store = makeStore();
    store.openSurface({ mode: 'fullscreen', activation, onClosed: jest.fn() });
    const state = store.getSnapshot();
    expect(state).toEqual(expect.objectContaining({ surfaceMode: 'fullscreen', activation, isOpen: false, chatId: '' }));
    expect(store.getChatId()).toBe('');
  });

  it('closeSurface() aborts the in-flight stream, closes, clears the activation, keeps chats and calls onClosed exactly once', () => {
    let signal: AbortSignal | undefined;
    mockFetchEventSource.mockImplementation((_url: string, options: { signal: AbortSignal }) => {
      signal = options.signal;
      return new Promise(() => {});
    });
    const store = makeStore();
    const onClosed = jest.fn();
    store.openSurface({ mode: 'fullscreen', activation, onClosed });
    store.open();
    store.sendMessage('hi');
    expect(signal?.aborted).toBe(false);
    store.closeSurface();
    expect(signal?.aborted).toBe(true);
    expect(store.getSnapshot()).toEqual(expect.objectContaining({ isOpen: false, activation: null, surfaceMode: 'drawer' }));
    expect(store.getSnapshot().chats).toEqual([expect.objectContaining({ author: 'user', messages: ['hi'] })]);
    expect(onClosed).toHaveBeenCalledTimes(1);
    store.closeSurface();
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('a later openSurface() without onClosed forgets the earlier callback', () => {
    const store = makeStore();
    const onClosed = jest.fn();
    store.openSurface({ mode: 'fullscreen', activation, onClosed });
    store.openSurface({ mode: 'fullscreen', activation });
    store.closeSurface();
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('resetActivation() starts the activation afresh with the given baseline', () => {
    const store = makeStore();
    store.openSurface({ mode: 'fullscreen', activation });
    store.resetActivation(0);
    expect(store.getSnapshot().activation).toEqual({ entryPoint: 'ai', isResumed: false, userMessageBaseline: 0 });
  });

  it('closeSurface() puts the surface back in drawer mode, and a later openSurface() sets fullscreen again', () => {
    const store = makeStore();
    store.openSurface({ mode: 'fullscreen', activation });
    store.open();
    store.closeSurface();
    expect(store.getSnapshot()).toEqual(expect.objectContaining({ surfaceMode: 'drawer', activation: null, isOpen: false }));
    store.openSurface({ mode: 'fullscreen', activation });
    store.reopen();
    expect(store.getSnapshot()).toEqual(expect.objectContaining({ surfaceMode: 'fullscreen', activation, isOpen: true }));
  });

  it('closeSurface() with the drawer open keeps the drawer mode and closes', () => {
    const store = makeStore();
    store.open();
    store.closeSurface();
    expect(store.getSnapshot()).toEqual(expect.objectContaining({ surfaceMode: 'drawer', activation: null, isOpen: false }));
  });

  it('setSurfaceMode(\'drawer\') forgets an onClosed whose full screen never opened, so a later drawer close does not run it', () => {
    const store = makeStore();
    const onClosed = jest.fn();
    store.openSurface({ mode: 'fullscreen', activation, onClosed });
    store.setSurfaceMode('drawer');
    store.open();
    store.closeSurface();
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('setSurfaceMode(\'fullscreen\') keeps the registered onClosed', () => {
    const store = makeStore();
    const onClosed = jest.fn();
    store.openSurface({ mode: 'fullscreen', activation, onClosed });
    store.setSurfaceMode('fullscreen');
    store.open();
    store.closeSurface();
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('resetActivation() is a no-op without an activation', () => {
    const store = makeStore();
    store.resetActivation(0);
    expect(store.getSnapshot().activation).toBeNull();
  });
});

describe('ChatSessionStore deferred reply commit', () => {
  type StreamOptions = { onopen: (response: unknown) => Promise<void>; onmessage: (ev: { event: string; data: string }) => void; onclose: () => void };

  const makeStore = (): ChatSessionStore => {
    const widgetConfig = createWidgetConfig(DEFAULT_CUSTOMIZATIONS, { searchSettings: { attrs_to_get: ['product_url', 'title'] } });
    const { widgetClient } = createMockWidgetClient(widgetConfig, 'wigmix_shopping_assistant', {
      getUid: jest.fn((cb: (uid: string) => void) => cb('test-uid')),
      getSid: jest.fn((cb: (sid: string) => void) => cb('test-sid')),
      generateUuid: jest.fn((cb: (uuid: string) => void) => cb('test-chat-id')),
    });
    const store = new ChatSessionStore();
    store.configure({ widgetClient, widgetConfig, persistChatEnabled: false });
    return store;
  };

  beforeEach(() => {
    mockFetchEventSource.mockReset();
    localStorage.clear();
    mockFetchEventSource.mockImplementation(async (_url: string, options: StreamOptions) => {
      await options.onopen({ ok: true, status: 200, headers: { get: (): string => 'text/event-stream' } });
      options.onmessage({ event: 'reqid', data: JSON.stringify({ value: 'req-1' }) });
      options.onmessage({ event: 'chat_token', data: JSON.stringify({ value: 'Hello there' }) });
      options.onclose();
    });
  });

  // The stream closed before the typed reply's reveal caught up, so the commit waits in the hook (deferCommit) and
  // runs from an effect. On that same render use-chat's attach effect has just been cleaned up (all cleanups run
  // before any effect), so the store's bridge is the no-op NULL_VOICE_BRIDGE when the commit runs. The streamed
  // bubble must still be cleared, or the reply shows twice until the next message.
  it('clears the reply bubble of the hook that deferred the commit, even while the bridge is detached', async () => {
    const store = makeStore();
    store.open();
    let pendingCommit: (() => void) | undefined;
    const resetReplyState = jest.fn();
    const detach = store.attachVoice({
      ...NULL_VOICE_BRIDGE,
      getTypewriterLength: () => 0,
      deferCommit: (commit) => { pendingCommit = commit; },
      resetReplyState,
    });
    await store.sendMessage('hi');
    expect(pendingCommit).toBeDefined();
    detach();
    pendingCommit?.();
    expect(resetReplyState).toHaveBeenCalledTimes(1);
    const botChats = store.getSnapshot().chats.filter((chat) => chat.author === 'bot');
    expect(botChats.map((chat) => chat.messages[0])).toEqual(['Hello there']);
  });
});
