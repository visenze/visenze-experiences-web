import type { Page, Request } from '@playwright/test';

/** Catalog field mappings the widgets receive (mirrors a typical backend response). */
export const fieldMappings = {
  main_image_url: 'main_image_url',
  product_url: 'product_url',
  title: 'title',
  price: 'price',
  original_price: 'original_price',
  brand: 'brand',
};

export interface MockProduct {
  id: string;
  title: string;
  price?: number;
  originalPrice?: number;
}

/** Host for product images. Served by the mock below as small generated pictures, so cards look real in screenshots. */
export const IMAGE_HOST = 'https://images.e2e.invalid';

export const toApiProduct = ({ id, title, price = 10, originalPrice }: MockProduct): Record<string, unknown> => ({
  product_id: id,
  main_image_url: `${IMAGE_HOST}/${encodeURIComponent(id)}.svg?title=${encodeURIComponent(title)}`,
  data: {
    product_url: `https://shop.test/product/${encodeURIComponent(id)}`,
    title,
    brand: 'E2E Brand',
    price: { currency: 'USD', value: `${price}.0` },
    ...(originalPrice ? { original_price: { currency: 'USD', value: `${originalPrice}.0` } } : {}),
  },
});

export const DEFAULT_PRODUCTS: MockProduct[] = [
  { id: 'pid-1', title: 'Product Title 1', price: 10 },
  { id: 'pid-2', title: 'Product Title 2', price: 20 },
  { id: 'pid-3', title: 'Product Title 3', price: 30, originalPrice: 40 },
  { id: 'pid-4', title: 'Product Title 4', price: 40 },
];

export interface ChatReply {
  /** The assistant's text. Product ids written as `[[pid]]` are rendered as product cards. */
  text?: string;
  products?: MockProduct[];
  chatId?: string;
  /** Respond with this HTTP status instead of a stream (400 = message rejected, 500 = server error). */
  status?: number;
  /** Stream part of the reply, then send an `error` event, like a server that gives up mid-answer. */
  failMidStream?: boolean;
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

const sse = (event: string, data: unknown): string => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

/** Splits a reply into word-sized `chat_token` events, the way the real backend streams it (never splitting `[[pid]]`). */
const toTokens = (text: string): string[] => text.match(/\[\[[^\]]*\]\]|\s*\S+/g) ?? [];

/** A product picture: a coloured tile with the product title, deterministic for a given id. */
const productImageSvg = (id: string, title: string): string => {
  const hue = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const label = title.replace(/[<>&"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">
<rect width="300" height="400" fill="hsl(${hue},45%,82%)"/><circle cx="150" cy="170" r="80" fill="hsl(${hue},45%,62%)"/>
<text x="150" y="330" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#333">${label}</text></svg>`;
};

/** Handle to the mocked backend: configure responses, then inspect what the widget sent. */
export interface ApiMock {
  /** Live mode only: backend calls that failed (HTTP >= 400 or no response). The test fails if there are any. */
  failed: string[];
  /** Every request that reached a mocked Rezolve/ViSenze API, in order. */
  requests: Request[];
  /** Requests whose URL matches `pattern`. */
  requestsTo: (pattern: RegExp) => Request[];
  /** Backend calls no mock handles. They are blocked, and the test fails at the end (see fixtures/test.ts). */
  unmocked: string[];
  /** Real-backend mode only: the URL of every backend call as it was sent (with `vtt_source` added), without the app key. */
  sentUrls?: string[];
  /** Set what the multisearch / product-search / recommendation endpoints return. */
  setSearchResults: (products: MockProduct[]) => void;
  /** Set what the chat endpoint streams back for the next message(s). */
  setChatReply: (reply: ChatReply) => void;
}

/**
 * Static files are not API calls: the test logos on the CDN (answered with a transparent pixel so tests stay offline and screenshots
 * stay stable) and the generated product pictures. Used in both modes; the real-backend mode only fakes the `/e2e/` logos of the tests.
 */
const serveStaticAssets = async (page: Page, cdn: RegExp): Promise<void> => {
  await page.route(cdn, (route) => route.fulfill({
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'),
  }));

  await page.route(`${IMAGE_HOST}/**`, (route) => {
    const url = new URL(route.request().url());
    const id = decodeURIComponent(url.pathname.slice(1).replace(/\.svg$/, ''));
    return route.fulfill({ contentType: 'image/svg+xml', body: productImageSvg(id, url.searchParams.get('title') ?? id) });
  });
};

/**
 * Mocks every Rezolve/ViSenze backend call, so tests are deterministic and need no real app key.
 * A call no mock handles is blocked (never sent to production) and recorded in `unmocked`, which fails the test.
 */
export const mockApi = async (page: Page): Promise<ApiMock> => {
  const requests: Request[] = [];
  const unmocked: string[] = [];
  let searchResults = DEFAULT_PRODUCTS;
  let chatReply: ChatReply = { text: 'Hello from the e2e assistant.' };
  // Conversations the mocked backend has seen, by chat id, so `/chat/history` can restore them after a reload.
  const history = new Map<string, Record<string, unknown>[]>();
  let requestCount = 0;

  const searchResponse = (): Record<string, unknown> => ({
    im_id: 'im1', reqid: 'r1', status: 'OK', method: 'product/multisearch', page: 1, limit: 20,
    total: searchResults.length, product_types: [], result: searchResults.map(toApiProduct),
    // The product the results are for (recommendation widgets show it, e.g. shoppable-lookbook's reference image).
    product_info: toApiProduct({ id: 'pid-ref', title: 'Reference Product', price: 99 }),
  });

  await page.route(/(rezolve\.com|visenze\.com)/, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    requests.push(request);

    if (/widget-?\/?configs?/.test(pathname)) {
      return route.fulfill({ headers: CORS, json: { fields_mappings: fieldMappings } });
    }
    if (/\/chat\/shopping-assistant/.test(pathname)) {
      if (chatReply.status) {
        return route.fulfill({ status: chatReply.status, headers: CORS, json: { error: 'mocked failure' } });
      }
      const tokens = toTokens(chatReply.text ?? '');
      const sent = chatReply.failMidStream ? tokens.slice(0, Math.ceil(tokens.length / 2)) : tokens;
      const params = new URL(request.url()).searchParams;
      const chatId = params.get('chat_id') || chatReply.chatId || 'chat-e2e-1';
      requestCount += 1;
      const reqid = `req-e2e-${requestCount}`;
      if (!chatReply.failMidStream) {
        history.set(chatId, [
          ...(history.get(chatId) ?? []),
          { type: 'human', reqid, message: params.get('q') ?? '' },
          { type: 'ai', reqid, message: chatReply.text ?? '', products: (chatReply.products ?? []).map(toApiProduct) },
        ]);
      }
      const body = [
        sse('chat_id', { value: chatId }),
        sse('reqid', { value: reqid }),
        ...(chatReply.products ?? []).map((p) => sse('product', toApiProduct(p))),
        ...sent.map((t) => sse('chat_token', { value: t })),
        ...(chatReply.failMidStream ? [sse('error', { value: 'mocked mid-stream failure' })] : []),
      ].join('');
      return route.fulfill({ headers: { ...CORS, 'content-type': 'text/event-stream' }, body });
    }
    if (/\/chat\/history/.test(pathname)) {
      const chatId = new URL(request.url()).searchParams.get('chat_id') ?? '';
      return route.fulfill({ headers: CORS, json: { status: 'OK', result: { messages: history.get(chatId) ?? [] } } });
    }
    if (/\/autocomplete/.test(pathname)) {
      return route.fulfill({ headers: CORS, json: { status: 'OK', reqid: 'r-ac', result: [{ text: 'red dress' }, { text: 'red shoes' }] } });
    }
    if (/multisearch|\/search|recommendations|productsearch|\/v1\/product\//.test(pathname)) {
      return route.fulfill({ headers: CORS, json: searchResponse() });
    }
    unmocked.push(`${request.method()} ${request.url().split('?')[0]}`);
    return route.abort();
  });

  await serveStaticAssets(page, /^https:\/\/cdn\.(visenze|rezolve)\.com\//);

  return {
    requests,
    unmocked,
    failed: [],
    requestsTo: (pattern) => requests.filter((r) => pattern.test(r.url())),
    setSearchResults: (products): void => { searchResults = products; },
    setChatReply: (reply): void => { chatReply = reply; },
  };
};

/** Query parameters of the most recent chat request the widget sent (`q` = the message, `pid` = product context). */
export const lastChatParams = (api: ApiMock): URLSearchParams | undefined => {
  const last = api.requestsTo(/\/chat\/shopping-assistant/).at(-1);
  return last ? new URL(last.url()).searchParams : undefined;
};

/**
 * Live mode (`--live`): the real backend answers. Nothing is mocked, but every backend call is recorded so tests can
 * assert on what was sent, and calls that fail (HTTP >= 400 or no response) are collected in `failed`.
 */
/** The `vtt_source` value sent with every real-backend call, to mark it as test traffic. */
export const TEST_TRAFFIC_SOURCE = process.env['E2E_VTT_SOURCE'] ?? 'visenze_admin';

export const watchRealApi = async (page: Page, skipTest: (reason: string) => never): Promise<ApiMock> => {
  const requests: Request[] = [];
  const failed: string[] = [];
  const isBackend = (url: string): boolean => /^https:\/\/[^/]*(rezolve|visenze)\.com\//.test(url) && !/^https:\/\/cdn\./.test(url);
  const withoutQuery = (url: string): string => url.split('?')[0] ?? url; // never report app_key
  page.on('request', (r) => { if (isBackend(r.url()) && r.method() !== 'OPTIONS') requests.push(r); });
  page.on('response', (r) => {
    if (isBackend(r.url()) && r.status() >= 400) failed.push(`${r.request().method()} ${withoutQuery(r.url())} -> HTTP ${r.status()}`);
  });
  page.on('requestfailed', (r) => {
    if (isBackend(r.url())) failed.push(`${r.method()} ${withoutQuery(r.url())} -> ${r.failure()?.errorText ?? 'failed'}`);
  });
  // Every call to the real backend carries `vtt_source=visenze_admin`, so the backend can tell that this is test traffic and not a shopper.
  // (The widget itself does not send it; E2E_VTT_SOURCE changes the value.) CDN files are not backend calls.
  const sentUrls: string[] = [];
  await page.route(/^https:\/\/(?!cdn\.)[^/]*(rezolve|visenze)\.com\//, (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'OPTIONS' || url.searchParams.has('vtt_source')) {
      return route.continue();
    }
    url.searchParams.set('vtt_source', TEST_TRAFFIC_SOURCE);
    sentUrls.push(withoutQuery(url.toString()) + `?vtt_source=${TEST_TRAFFIC_SOURCE}`);
    return route.continue({ url: url.toString() });
  });
  // A test that scripts the backend's answer cannot run against the real one: it is reported as skipped, not failed.
  await serveStaticAssets(page, /^https:\/\/cdn\.(visenze|rezolve)\.com\/e2e\//);
  const notInLive = (): never => skipTest('Needs a scripted backend reply, so it runs with the mocked backend only (not --real).');
  return {
    requests,
    unmocked: [],
    failed,
    sentUrls,
    requestsTo: (pattern) => requests.filter((r) => pattern.test(r.url())),
    setSearchResults: notInLive,
    setChatReply: notInLive,
  };
};
