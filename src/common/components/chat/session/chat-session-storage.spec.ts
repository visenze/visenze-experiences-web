import {
  buildChatIdStorageKey, buildSnapshotStorageKey, loadMessageSnapshot, loadStoredChatId, persistChatId, persistMessageSnapshot, persistScrollTop, removeMessageSnapshot,
} from './chat-session-storage';
import type { Chat } from '../use-chat';

describe('chat session storage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.useRealTimers());

  it('round-trips a chat id within the TTL', () => {
    persistChatId('k', 'abc');
    expect(loadStoredChatId('k', 60_000)).toBe('abc');
  });

  it('returns undefined beyond the TTL', () => {
    jest.useFakeTimers().setSystemTime(1_000_000);
    persistChatId('k', 'abc');
    jest.setSystemTime(1_000_000 + 60_001);
    expect(loadStoredChatId('k', 60_000)).toBeUndefined();
  });

  it('returns undefined for missing or malformed values', () => {
    expect(loadStoredChatId('missing', 1000)).toBeUndefined();
    localStorage.setItem('k', '{not json');
    expect(loadStoredChatId('k', 1000)).toBeUndefined();
  });

  it('builds the storage key with an optional scope', () => {
    expect(buildChatIdStorageKey(5)).toBe('visenze_shopping_assistant_chat_id_5');
    expect(buildChatIdStorageKey(5, 'p1')).toBe('visenze_shopping_assistant_chat_id_5__p1');
  });
});

describe('message snapshot storage', () => {
  const chat = (n: number): Chat => ({ chatId: 'c1', requestId: `r${n}`, author: 'bot', messages: [`m${n}`], products: [] });

  afterEach(() => {
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  it('keys the snapshot next to the chat-id key', () => {
    expect(buildSnapshotStorageKey('visenze_shopping_assistant_chat_id_1234')).toBe('visenze_shopping_assistant_chat_id_1234__snapshot');
  });

  it('round-trips the chats and scroll position for the same chat id', () => {
    persistMessageSnapshot('k', { chatId: 'c1', chats: [chat(1)], scrollTop: 42 });
    expect(loadMessageSnapshot('k', 'c1')).toEqual({ chatId: 'c1', chats: [chat(1)], scrollTop: 42 });
  });

  it('returns undefined for a different chat id, missing or malformed values', () => {
    persistMessageSnapshot('k', { chatId: 'c1', chats: [chat(1)] });
    expect(loadMessageSnapshot('k', 'other')).toBeUndefined();
    expect(loadMessageSnapshot('missing', 'c1')).toBeUndefined();
    sessionStorage.setItem('bad', '{nope');
    expect(loadMessageSnapshot('bad', 'c1')).toBeUndefined();
    sessionStorage.setItem('shape', JSON.stringify({ chatId: 'c1', chats: 'x' }));
    expect(loadMessageSnapshot('shape', 'c1')).toBeUndefined();
  });

  it('drops chats that are not the expected shape and ignores a non-numeric scroll position', () => {
    sessionStorage.setItem('k__scroll', JSON.stringify({ chatId: 'c1', scrollTop: 'x' }));
    sessionStorage.setItem('k', JSON.stringify({
      chatId: 'c1',
      chats: [chat(1), null, { chatId: 'c1' }, { ...chat(2), author: 'robot' }, { ...chat(3), messages: [1] }, chat(4)],
    }));
    const loaded = loadMessageSnapshot('k', 'c1');
    expect(loaded?.chats.map((c) => c.requestId)).toEqual(['r1', 'r4']);
    expect(loaded?.scrollTop).toBeUndefined();
    sessionStorage.setItem('null', 'null');
    expect(loadMessageSnapshot('null', 'c1')).toBeUndefined();
  });

  it('keeps only the newest chats', () => {
    const many = Array.from({ length: 45 }, (_unused, i) => chat(i));
    persistMessageSnapshot('k', { chatId: 'c1', chats: many });
    const loaded = loadMessageSnapshot('k', 'c1');
    expect(loaded?.chats).toHaveLength(30);
    expect(loaded?.chats[29]?.requestId).toBe('r44');
  });

  it('keeps the scroll position under its own key, so saving it does not rewrite the chats', () => {
    persistMessageSnapshot('k', { chatId: 'c1', chats: [chat(1)] });
    const before = sessionStorage.getItem('k');
    persistScrollTop('k', 'c1', 90);
    expect(sessionStorage.getItem('k')).toBe(before);
    expect(loadMessageSnapshot('k', 'c1')?.scrollTop).toBe(90);
    expect(loadMessageSnapshot('k', 'c1')?.chats).toEqual([chat(1)]);
  });

  it('ignores a scroll position saved for another chat id', () => {
    persistMessageSnapshot('k', { chatId: 'c1', chats: [chat(1)] });
    persistScrollTop('k', 'other', 90);
    expect(loadMessageSnapshot('k', 'c1')?.scrollTop).toBeUndefined();
  });

  it('drops a saved scroll position once the conversation outgrows the cache', () => {
    persistMessageSnapshot('k', { chatId: 'c1', chats: [chat(1)] });
    persistScrollTop('k', 'c1', 90);
    persistMessageSnapshot('k', { chatId: 'c1', chats: Array.from({ length: 31 }, (_unused, i) => chat(i)) });
    expect(loadMessageSnapshot('k', 'c1')?.scrollTop).toBeUndefined();
  });

  it('removes a snapshot', () => {
    persistMessageSnapshot('k', { chatId: 'c1', chats: [chat(1)], scrollTop: 5 });
    removeMessageSnapshot('k');
    expect(sessionStorage.getItem('k__scroll')).toBeNull();
    expect(loadMessageSnapshot('k', 'c1')).toBeUndefined();
  });

  it('does not throw when storage is blocked or full', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadMessageSnapshot('k', 'c1')).toBeUndefined();
    expect(() => persistMessageSnapshot('k', { chatId: 'c1', chats: [chat(1)] })).not.toThrow();
    expect(() => removeMessageSnapshot('k')).not.toThrow();
  });
});

