import type { ProductReference } from '../../../types/image';
import type { Chat } from '../use-chat';

const CHAT_ID_STORAGE_PREFIX = 'visenze_shopping_assistant_chat_id_';

interface StoredChatId {
  chatId: string;
  timestamp: number;
}

export const buildChatIdStorageKey = (placementId: string | number, scopeKey?: string): string => (
  `${CHAT_ID_STORAGE_PREFIX}${placementId}${scopeKey ? `__${scopeKey}` : ''}`
);

// Only the chat id (plus a sliding TTL) is stored client-side; messages are always re-fetched
// from the backend on restore (see fetchChatHistory) so the UI can't drift from the server.
export const loadStoredChatId = (key: string, ttlMs: number): string | undefined => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return undefined;
    }
    const stored = JSON.parse(raw) as StoredChatId;
    if (stored.chatId && stored.timestamp && Date.now() - stored.timestamp <= ttlMs) {
      return stored.chatId;
    }
  } catch {
    // Ignore a malformed value, or storage that is blocked or throwing (Safari private mode, cookies
    // disabled): fall back to a fresh session.
  }
  return undefined;
};

// Storage can be blocked or full (Safari private mode, cookies disabled, quota): the chat then works
// for the page's lifetime but is not resumable, rather than throwing out of an effect or a send.
export const removeStoredItem = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Not resumable; nothing to clean up.
  }
};

// Called on open/send/close to slide the TTL forward instead of expiring mid-conversation.
export const persistChatId = (key: string, chatId: string): void => {
  const snapshot: StoredChatId = { chatId, timestamp: Date.now() };
  try {
    localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // Not resumable (see removeStoredItem).
  }
};

// A bot message the frontend injected itself (greeting/opening message/openWithMessage) — the
// backend never sees these, so they're absent from the history endpoint and must be stored here.
// `afterRequestId` is the marker: the requestId of the last backend message that preceded it
// ('' = none, i.e. it opened the conversation), so restore can splice it back in at the same spot.
export interface InjectedMessage {
  text: string;
  nextSteps?: string[];
  afterRequestId: string;
}

interface StoredInjectedMessages {
  chatId: string;
  messages: InjectedMessage[];
}

export const buildInjectedStorageKey = (chatIdStorageKey: string): string => `${chatIdStorageKey}__injected`;

// Reference-product cards of the user's messages. The backend history has no notion of them, so they are kept
// here keyed by the request id of the turn they started, and re-attached to the restored user messages.
export const buildProductReferenceStorageKey = (chatIdStorageKey: string): string => `${chatIdStorageKey}__productrefs`;

interface StoredProductReferences {
  chatId: string;
  references: Record<string, ProductReference>;
}

export const loadProductReferences = (key: string, chatId: string): Record<string, ProductReference> => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return {};
    }
    const stored = JSON.parse(raw) as StoredProductReferences;
    return stored.chatId === chatId && stored.references && typeof stored.references === 'object' ? stored.references : {};
  } catch {
    // Ignore a malformed value: the conversation just restores without its reference cards.
    return {};
  }
};

export const persistProductReferences = (key: string, chatId: string, references: Record<string, ProductReference>): void => {
  const snapshot: StoredProductReferences = { chatId, references };
  try {
    localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // Not resumable (see removeStoredItem).
  }
};

export const loadInjectedMessages = (key: string, chatId: string): InjectedMessage[] => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return [];
    }
    const stored = JSON.parse(raw) as StoredInjectedMessages;
    return stored.chatId === chatId && Array.isArray(stored.messages) ? stored.messages : [];
  } catch {
    // Ignore a malformed value: the conversation just restores without its injected messages.
    return [];
  }
};

export const persistInjectedMessages = (key: string, chatId: string, messages: InjectedMessage[]): void => {
  const snapshot: StoredInjectedMessages = { chatId, messages };
  try {
    localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // Not resumable (see removeStoredItem).
  }
};

// Splices injected messages into the history-derived chats right after the backend message their
// marker names (or at the very start for ''). A marker that no longer matches anything (e.g.
// trimmed history) falls back to the end. Returns the chats plus the nextSteps of an injected
// message that ended up last, since only then are its chips the live suggestions.
export const mergeInjectedMessages = (
  historyChats: Chat[],
  injected: InjectedMessage[],
  chatId: string,
): { chats: Chat[]; trailingNextSteps: string[] | null } => {
  const merged = [...historyChats];
  const insertedAfter = new Map<string, number>();
  let lastInjected: InjectedMessage | null = null;
  injected.forEach((entry) => {
    const alreadyInserted = insertedAfter.get(entry.afterRequestId) ?? 0;
    insertedAfter.set(entry.afterRequestId, alreadyInserted + 1);
    let anchor = -1;
    if (entry.afterRequestId) {
      anchor = merged.map((c) => c.requestId).lastIndexOf(entry.afterRequestId);
    }
    const index = entry.afterRequestId && anchor === -1 ? merged.length : anchor + 1 + alreadyInserted;
    merged.splice(index, 0, {
      chatId, requestId: '', author: 'bot', messages: [entry.text], products: [],
    });
    lastInjected = index === merged.length - 1 ? entry : null;
  });
  return { chats: merged, trailingNextSteps: (lastInjected as InjectedMessage | null)?.nextSteps ?? null };
};

// A render cache of the conversation so a page that just loaded can paint the chat at once instead of waiting for the
// history fetch. It is only that: the backend history replaces it as soon as it arrives. Held in sessionStorage (it belongs
// to this tab's visit) and tied to the chat id, so it can never show a different conversation than the one being resumed.
export interface MessageSnapshot {
  chatId: string;
  chats: Chat[];
  // Kept under its own small key (see buildScrollStorageKey) so a scroll does not re-serialise every chat.
  scrollTop?: number;
}

// The newest chats only: a long conversation with product grids would otherwise outgrow the storage quota.
export const MAX_SNAPSHOT_CHATS = 30;

export const buildSnapshotStorageKey = (chatIdStorageKey: string): string => `${chatIdStorageKey}__snapshot`;

const buildScrollStorageKey = (snapshotKey: string): string => `${snapshotKey}__scroll`;

// A snapshot is read back from storage and rendered, so each chat is checked for the fields the renderer relies on: an
// entry from an older build or one edited by hand is dropped rather than allowed to crash the chat.
const AUTHORS = ['user', 'bot', 'products', 'options'];
const isSnapshotChat = (value: unknown): value is Chat => {
  const chat = value as Partial<Chat> | null;
  return !!chat
    && typeof chat === 'object'
    && typeof chat.chatId === 'string'
    && typeof chat.requestId === 'string'
    && typeof chat.author === 'string' && AUTHORS.includes(chat.author)
    && Array.isArray(chat.messages) && chat.messages.every((message) => typeof message === 'string')
    && (chat.products === undefined || Array.isArray(chat.products));
};

const loadScrollTop = (snapshotKey: string, chatId: string): number | undefined => {
  try {
    const raw = sessionStorage.getItem(buildScrollStorageKey(snapshotKey));
    const stored = raw ? JSON.parse(raw) as { chatId?: unknown; scrollTop?: unknown } : undefined;
    return stored && stored.chatId === chatId && typeof stored.scrollTop === 'number' ? stored.scrollTop : undefined;
  } catch {
    return undefined;
  }
};

export const loadMessageSnapshot = (key: string, chatId: string): MessageSnapshot | undefined => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) {
      return undefined;
    }
    const stored = JSON.parse(raw) as MessageSnapshot;
    if (!stored || stored.chatId !== chatId || !Array.isArray(stored.chats)) {
      return undefined;
    }
    return { chatId: stored.chatId, chats: stored.chats.filter(isSnapshotChat), scrollTop: loadScrollTop(key, chatId) };
  } catch {
    // Malformed, or storage blocked: the chat just paints when the history arrives.
    return undefined;
  }
};

// Only the position is written, not the chats: scrolling stops often and the chats can be large.
export const persistScrollTop = (snapshotKey: string, chatId: string, scrollTop: number): void => {
  try {
    sessionStorage.setItem(buildScrollStorageKey(snapshotKey), JSON.stringify({ chatId, scrollTop }));
  } catch {
    // Storage blocked or full: the chat just opens at the bottom on the next page.
  }
};

export const persistMessageSnapshot = (key: string, snapshot: MessageSnapshot): void => {
  try {
    sessionStorage.setItem(key, JSON.stringify({ chatId: snapshot.chatId, chats: snapshot.chats.slice(-MAX_SNAPSHOT_CHATS) }));
  } catch {
    // Storage blocked or full: no render cache for the next page, nothing else lost.
    return;
  }
  if (snapshot.scrollTop !== undefined) {
    persistScrollTop(key, snapshot.chatId, snapshot.scrollTop);
  } else if (snapshot.chats.length > MAX_SNAPSHOT_CHATS) {
    // A saved position was measured in a shorter list than the cache now stands for: do not restore it.
    try {
      sessionStorage.removeItem(buildScrollStorageKey(key));
    } catch {
      // Nothing to clean up.
    }
  }
};

export const removeMessageSnapshot = (key: string): void => {
  try {
    sessionStorage.removeItem(key);
    sessionStorage.removeItem(buildScrollStorageKey(key));
  } catch {
    // Nothing to clean up.
  }
};
