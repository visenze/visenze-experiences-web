# Changelog

All notable changes to this project will be documented in this file.

The format is an adaptation of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added


### Fixed


### Changed


### Removed


### Deprecated


### Security


### Build


### Chore

## [1.0.43](https://github.com/visenze/visenze-experiences-web/compare/1.0.42...1.0.43)

<!-- BEGIN visenze-experiences-web 1.0.43 -->

### Added

- shopping-assistant: Docked display mode. Set `customizations.popup.displayMode: 'docked'` to pin the assistant to the `popup.position` side of the window and resize the host page beside it instead of covering it; options `dockedPanelWidth` (px, `'20%'`, or per device such as `{ desktop: 320, tablet: 220 }`), `dockedMinWindowWidth` (default 700; narrower windows get the modal), `pushSelector` and `dockedZIndex`, and a `wigmix:dock` event plus `wigmix-docked` classes on `<html>` so the site can adapt. Falls back to the regular modal drawer when the window is narrower than `dockedMinWindowWidth`, and when the page can't be made to give way on a tablet-sized window; on a desktop-sized window it falls back to an overlay instead. See `docs/customization.md`.
- shopping-assistant: Docked mode keeps a centred page (`max-width` + `margin: auto` on the pushed element) centred in the room beside the panel; opt out with `data-wigmix-dock-centering="off"`.

### Changed

- ai_assistant: Entry points renamed to match the existing widgets. The chat-button entry (opens the side drawer, like shopping-assistant) is now `basic` (was `launcher`), and the camera / mic / Ask AI bar (like ai-search-launcher) is now `launcher` (was `search-bar`). Its settings move from `customizations.aiAssistant.searchBar` to `customizations.aiAssistant.launcher`. The default entry is `basic`, and the `entry` value sent with analytics events uses the new names. **Breaking:** an element with `data-entry="launcher"` now shows the camera / mic / Ask AI bar instead of the chat button; use `data-entry="basic"` for the chat button. `search-bar` is no longer recognized (it falls back to `basic` with a console warning). `prompt-box` and `embedded` are unchanged.
- All widgets: Smaller bundles. The Shadow DOM wrapper no longer uses `react-shadow`, which also bundled React's server renderer (`react-dom/server`) for a server-side rendering mode the widgets never use. Saves about 73 KB raw / 23 KB gzip per widget. Rendering and style isolation are unchanged. The `react-shadow` dependency is removed.
- ai_assistant, embedded_shopping_assistant, ai_search_launcher: Only the HeroUI styles they use (`input`, `skeleton`) are bundled, instead of all HeroUI component styles. Saves about 31 KB raw / 3 KB gzip per widget.
- All widgets: Smaller bundles. HeroUI's `tailwind-variants` now uses the same `tailwind-merge` copy as `@heroui/theme` (through a small build-time adapter, `src/common/build-shims/tailwind-merge-v1-compat.ts`, wired in `webpack.util.js`) instead of bundling a second, older copy. Saves about 21 KB raw / 6.5 KB gzip per widget. Class merging is unchanged (checked against every HeroUI `input` and `skeleton` variant).
- ai_assistant, shopping_assistant, embedded_shopping_assistant, ai_search_launcher: Smaller bundles. These widgets are now built with Preact (`preact/compat`) instead of React, which saves about 210 KB raw / 35 KB gzip per widget (e.g. ai_assistant 203 KB -> 168 KB gzip). Behaviour and the integration snippet are unchanged; other widgets keep React. Includes two fixes needed under Preact: pressing Enter in the chat input sends the message again, and scrolling the chat drawer while a reply is loading no longer scrolls the whole drawer out of view.
- ai_assistant, shopping_assistant, embedded_shopping_assistant, ai_search_launcher: Smaller bundles. Texts are formatted by a small in-house replacement for react-intl (`src/common/locales/intl-lite.tsx`) instead of react-intl, which saves about 16 KB gzip per widget. Output is identical for all built-in texts. Custom texts set through `localization.text` support simple `{name}` arguments, like the built-in ones; ICU plural / select / number / date syntax is not formatted in these widgets.
- ai_assistant, shopping_assistant, embedded_shopping_assistant, ai_search_launcher: Smaller bundles. Image upload (click, drag and drop, file type check) uses a small in-house replacement for react-dropzone (`src/common/components/dropzone-lite.ts`), which saves about 15 KB gzip per widget. Behaviour is unchanged.
- ai_assistant, shopping_assistant, embedded_shopping_assistant, ai_search_launcher: Smaller bundles. The chat input and the voice-fallback text box use a small in-house replacement for HeroUI's `Input` / `Textarea` and `HeroUIProvider` (`src/common/components/heroui-lite/`), which removes React Aria and HeroUI's input styles from these widgets and saves about 22 KB gzip per widget. The look, the `data-slot` attributes custom CSS can target, and keyboard / focus behaviour are unchanged.
- ai_assistant, shopping_assistant, embedded_shopping_assistant, ai_search_launcher: Smaller bundles. `@heroui/shared-utils` 2.1.3 bundles its own copy of React; a build-only shim (`src/common/build-shims/heroui-shared-utils.ts`) leaves it out, which saves about 2.6 KB gzip per widget. Behaviour is unchanged.
- ai_assistant, shopping_assistant, embedded_shopping_assistant, ai_search_launcher: Smaller bundles. The mobile / tablet / desktop breakpoint check uses a small in-house replacement for react-responsive (`src/common/components/hooks/react-responsive-lite.ts`), which saves about 1.7 KB gzip per widget. Behaviour is unchanged.

### Fixed

- ai_assistant, shopping_assistant, embedded_shopping_assistant, ai_search_launcher: A typed reply sometimes showed twice (the finished message plus the still-visible "typing" bubble) until the next message was sent. It happened when the reply stream ended before the typing reveal had caught up.
- shopping_assistant: Clicking the new-chat button several times within ~4 seconds added the opening greeting once per click. Each click now cancels the previous click's pending greeting, and so does `openWithMessage`, so only one greeting shows.

<!-- END visenze-experiences-web 1.0.43 -->

## [1.0.42](https://github.com/visenze/visenze-experiences-web/compare/1.0.41...1.0.42)

<!-- BEGIN visenze-experiences-web 1.0.42 -->

### Added

- New `shop-the-look-v2` widget ("Shop the look"): shows a reference outfit image beside recommended products from the Multisearch Outfit Recommendations API. Queries by product (`data-pid`, shows the best outfit image) or by image (`data-im-url`, shows the temporary query image). Optional `searchSettings.boi_only`. The legacy `shop-the-look` widget is unchanged.
- All widgets using the common product card: New optional `customizations.productCard.layout` setting (`details`: `stacked` or `inline`, `uppercase`). Cards without it render as before.
- All widgets using the common chat window: links written by the assistant (`[label](url)`) are now clickable. Only `http`, `https`, `mailto` and site-relative (`/…`) links are clickable by default; `javascript:`/`data:`/`vbscript:` links never are. Configurable through the new `customizations.chatbot.links` setting (`enabled`, `openInNewTab`, `allowedProtocols`, `allowRelative`, `underline`, `fontColor`, `fontColorDark`).
- All widgets using the common chat module: a failed reply now shows a message in the chat instead of nothing — one text when the server reports an error, one when it rejects the message (HTTP 400), and one when the connection fails. The texts (`chatTemporaryError`, `chatInvalidMessageError`, `chatNetworkError`) are included in all supported languages and can be changed through `localization.text`. The new `customizations.chatbot.errorMessage` setting turns it off (`enabled`), skips the connection-failure case (`showOnNetworkError`), and sets the bubble's colors and border (`fontColor`, `fontColorDark`, `backgroundColor`, `backgroundColorDark`, `border`).
- shopping-assistant: New optional `callbacks.onWidgetOpen(placementId)` callback, fired each time the chat popup opens (trigger button, `openWidget`, `sendChatMessage` or `openWithMessage`). Use it for the page's own analytics, or, with several chatbot placements on one page, to close the other popups with `closeWidget()` even when the shopper used a built-in trigger button. See `docs/multiple-chatbot-placements.md`.

<!-- END visenze-experiences-web 1.0.42 -->

## [1.0.41](https://github.com/visenze/visenze-experiences-web/compare/1.0.40...1.0.41)

<!-- BEGIN visenze-experiences-web 1.0.41 -->

### Added

- All widgets using the common product card: New `customizations.productCard.addToCart.options` setting (`enable`, plus a list of `fields`) for options the shopper must choose before a product can be added to cart, such as size, width or colour. Each field names a catalog field (or a `displaySettings.productDetails` key) and a `layout`:
  - `CAROUSEL`: a scrollable row of values, sorted numerically when all the values are numbers.
  - `RADIO`: radio buttons. A field with more than 3 values falls back to `DROPDOWN`.
  - `DROPDOWN`: a drop-down list.
  - `NONE`: the field is ignored.

  Each field can also set a `label` and a `callbackKey`. Clicking Add to Cart opens a pop-up where every shown field must be chosen. Fields with only one value are pre-selected, and fields the product has no values for are skipped; if no fields are left, the product is added directly, as before. The chosen values are passed to `callbacks.onAddToCartToggle` as a new fourth `selectedOptions` argument, keyed by each field's `callbackKey` (or `field` when unset). The option fields are added to `attrs_to_get` automatically. Without `options`, or with `enable: false`, Add to Cart works as before.
- shopping-assistant, embedded-shopping-assistant, ai-search-launcher: When the chat agent adds a product to cart and that product has add-to-cart options, the same pop-up asks the shopper for the options first, one product at a time. Products without options are added directly, as before.

### Fixed

- shopping-assistant: `customizations.chatbot.startMuted` is now applied. With it on, voice reading starts muted when the widget loads, so replies aren't spoken until the shopper turns voice on with the header speaker button. ai-search-launcher and embedded-shopping-assistant already did this.
- Chat widgets: closing the chat while a reply is still streaming no longer leaves the input disabled when the conversation is shown again.
- Chat widgets: a blocked or full `localStorage` (e.g. Safari private mode) no longer throws while restoring or saving a conversation; the chat just is not resumable.
- Chat widgets: a history restore still in flight when the widget is re-rendered or disposed no longer clears the stored chat id.
- ai_assistant: Using the `search-bar` camera or mic button with `chatMode: 'drawer'` opens a drawer whose input works, and reopening the drawer with Ask AI plays the greeting again.
- ai_assistant: The `embedded` entry's content is inside a labelled region landmark (accessibility: all page content contained by landmarks).
- (internal) The add-to-cart options flow (held-back `<<ADD_TO_CART>>` tokens, the `options` chat bubble) is implemented in `ChatSessionStore`, so it works with the session store `useChat` now wraps.

### Changed

- `FullScreenChatContainer` restores the page's previous inline `overflow` on close and on unmount (affects ai-search-launcher and embedded-shopping-assistant as well).
- Chat widgets with `productGrid.*.horizontalScroll`: the product row has no side padding (the first card is flush left, a sliver of the next card shows on the right) and scrolls instantly for visitors who prefer reduced motion.
- Secondary text in the image entry screen, breadcrumb trail and AI Overview uses a darker gray (`gray-600`) for contrast.
- Build: Tailwind only scans `src/common` and the widget being built, so each bundle no longer
  carries other widgets' utility classes (shopping-assistant: −28 KB minified, −4 KB brotli).

<!-- END visenze-experiences-web 1.0.41 -->

## [1.0.40](https://github.com/visenze/visenze-experiences-web/compare/1.0.39...1.0.40)

<!-- BEGIN visenze-experiences-web 1.0.40 -->

### Fixed

- shopping-assistant, embedded-shopping-assistant, ai-search-launcher: With `customizations.chatbot.persistChatEnabled` on, bot messages injected by the frontend itself (the opening/greeting messages and messages passed to `openWithMessage`) are no longer lost when the page is refreshed. The backend chat history never contains them, so each is now saved in `localStorage` alongside the chat id, together with its suggestion chips and the request ID of the backend turn it followed. On restore it is merged back into the history right after that turn (or at the top if it opened the conversation), and its chips are restored as suggestions when it is the last message. Stored messages follow the chat id's lifecycle: they are cleared when a new chat starts or the session expires. A refresh before the user's first message still starts a fresh chat, as before.

<!-- END visenze-experiences-web 1.0.40 -->

## [1.0.39](https://github.com/visenze/visenze-experiences-web/compare/1.0.38...1.0.39)

<!-- BEGIN visenze-experiences-web 1.0.39 -->

### Fixed

- shopping-assistant: On touch devices (e.g. iOS Safari), the chat input is no longer focused automatically when the dialog opens. The script-driven focus fired while the dialog was still animating in could leave the conversation impossible to scroll after closing and reopening the widget, or after a page refresh with a saved chat, until the user focused and dismissed the keyboard by hand. The input is still auto-focused where the primary pointer is a mouse or trackpad.

<!-- END visenze-experiences-web 1.0.39 -->

## [1.0.38](https://github.com/visenze/visenze-experiences-web/compare/1.0.37...1.0.38)

<!-- BEGIN visenze-experiences-web 1.0.38 -->

### Added

- shopping-assistant, embedded-shopping-assistant, ai-search-launcher: New `customizations.chatbot.attrsToUse` option (e.g. `['description', 'tags']`) to choose which product fields the chat agent's LLM can read, sent as the comma-separated `attrs_to_use` parameter of the shopping-assistant API. Unset or empty, the parameter is not sent and the backend's default fields are used, as before.

- shopping-assistant: The popup trigger button can now show a configurable brand logo, the same way the ai-search-launcher's "AI Mode" entry-point button does. Set `customizations.popup.triggerIcon.url` to a logo image; it renders at its natural aspect ratio (24px tall by default, width following the image up to 240px) instead of being squeezed into a fixed 24x24 icon. New optional `triggerIcon.height`/`width` size the logo in pixels, and `triggerIcon.padding.x`/`padding.y` adjust the space around it (applied only when a logo is shown). `layout` still chooses between `ICON`, `TEXT`, `ICON_TEXT` and `TEXT_ICON`, and `color`/`colorDark` tint the logo — set them to `DEFAULT_ICON_COLOR` to render the logo in its original colors. Without `triggerIcon.url`, the default chat icon is shown as before. Other popup widgets keep their fixed-size trigger icon. New `wigmix-entry-logo` class name on the logo element.

<!-- END visenze-experiences-web 1.0.38 -->

## [1.0.37](https://github.com/visenze/visenze-experiences-web/compare/1.0.36...1.0.37)

<!-- BEGIN visenze-experiences-web 1.0.37 -->

### Added

- ai-search-launcher: New `customizations.launcher.askAiEntryIcon` option to brand the "AI Mode" entry-point button with a configurable logo, the same way the popup trigger button works (`url`, plus optional `color`/`colorDark` to tint it; left unset, the logo renders in its original colors at its natural aspect ratio). `layout` (`ICON` — the default when `url` is set — `TEXT`, `ICON_TEXT` or `TEXT_ICON`) chooses whether the logo replaces the button text or sits beside it, and `height`/`width` size the logo in pixels without stretching it (by default a logo-only button keeps the camera button's border and height, with a 32px-tall logo and an even inset on all sides; beside text the logo is 22px); the text itself remains configurable via the `triggerAskAi` locale string. Without `askAiEntryIcon.url`, the button shows "AI Mode" text as before.
- shopping-assistant, ai-search-launcher, embedded-shopping-assistant: New per-viewport `customizations.productGrid.<mobile|tablet|desktop>.horizontalScroll` option to show chat product results as one horizontally scrollable row instead of a wrapping grid (off by default). `productsPerRow` cards are fully visible at once with a small peek of the neighbouring cards at each edge, `marginHorizontal` sets the space between cards, and round previous/next arrows (hidden at the start/end of the row) move `cardsPerScroll` cards per click (default 2); swipe/trackpad scrolling snaps to cards. The arrows use `customizations.buttons.icon` colors when set, falling back to a white background. New `a11yScrollProductsPrev`/`a11yScrollProductsNext` locale strings label the arrows.
- Structured, configurable welcome block (`customizations.chatbot.welcomeScreen`: `enabled`, `title`, `intro`, `suggestionsLabel`, `suggestions`, `spokenGreeting`, `spokenGreetingEnabled`) for ai-search-launcher and shopping-assistant, replacing the chat-bubble greeting when enabled; `spokenGreeting` is narrated (not shown) when voice greetings are on.
- shopping-assistant: New `openWithMessage(message, nextSteps?, options?)` method on the widget client to open the chat with a message from the assistant (not the user) and, optionally, a list of clickable next-step replies. By default the message is appended to the existing conversation; pass `{ newChat: true }` to start a completely new chat instead.

<!-- END visenze-experiences-web 1.0.37 -->

## [1.0.36](https://github.com/visenze/visenze-experiences-web/compare/1.0.35...1.0.36)

<!-- BEGIN visenze-experiences-web 1.0.36 -->

### Added

- shopping-assistant, ai-search-launcher, embedded-shopping-assistant: New `customizations.chatbot.botIcon` option to replace the default sparkle icon shown beside each chat answer with a configurable brand logo, the same way other configurable icons work (`url`, plus optional `color`/`colorDark` to tint it; left unset, the logo renders in its original colors). In embedded-shopping-assistant, the logo also replaces the sparkle beside the "AI Overview" label. Without `botIcon.url`, the default sparkle icon is shown as before.

<!-- END visenze-experiences-web 1.0.36 -->

## [1.0.35](https://github.com/visenze/visenze-experiences-web/compare/1.0.34...1.0.35)

<!-- BEGIN visenze-experiences-web 1.0.35 -->

### Fixed

- embedded-shopping-assistant: AI-embedded `<<ADD_TO_CART>>`/`<<ADD_TO_WISHLIST>>` tokens in a streamed reply now also trigger the host's `onAddToCartToggle`/`onAddToWishlistToggle` callbacks, consistent with every other widget using the shared chat hook (previously suppressed for this widget specifically).
- shopping-assistant, ai-search-launcher, embedded-shopping-assistant: Voice narration of a long, multi-sentence reply no longer fires every sentence's synthesis request in parallel, which could trip the voice provider's rate limit (HTTP 429). Concurrent synthesis requests are now capped, and a 429 response is retried automatically (honoring a `Retry-After` header when given) instead of silently dropping that sentence's narration.

### Changed

- shopping-assistant: Now uses the same shared chat window/row components as ai-search-launcher and embedded-shopping-assistant instead of its own duplicated chat implementation. Product images still fill their card at full size as before.

<!-- END visenze-experiences-web 1.0.35 -->

## [1.0.34](https://github.com/visenze/visenze-experiences-web/compare/1.0.33...1.0.34)

<!-- BEGIN visenze-experiences-web 1.0.34 -->

### Added

- shopping-assistant, ai-search-launcher, embedded-shopping-assistant: A returning visitor's conversation can now be resumed instead of always starting fresh. Only the conversation id is kept client-side (in `localStorage`, scoped per placement) with a sliding TTL; the actual messages are always re-fetched from the backend's chat-history endpoint as soon as the widget mounts. Controlled via `customizations.chatbot.persistChatEnabled` (default disabled — opt in per deployment) and `customizations.chatbot.persistChatTtlMinutes` (default `30`). ai-search-launcher resumes the same conversation regardless of which entry point (image/mic/Ask AI) reopens it; embedded-shopping-assistant additionally scopes the stored session to its `query` prop, so a conversation persists while the visitor stays on the same product but starts fresh for a different one.
- ai-search-launcher: The image and mic entry points now show and narrate their own configurable prompt (`customizations.launcher.greetings.image`/`.mic`) every time they're opened, including when resuming an existing conversation — but that prompt is label/narration only and never becomes part of the conversation's chat history, so opening camera or mic and never submitting anything leaves no trace of a conversation ever having started. "Ask AI" is unchanged: its own greeting (`customizations.launcher.greetings.ai`) still becomes the conversation's real opening message.
- embedded-shopping-assistant: The chat surface now stays anchored to the top of its content as a reply streams in, instead of auto-scrolling to follow the newest text/products the way ai-search-launcher's and shopping-assistant's chat surfaces do.
- camera-search, embedded-search-results, in-page-carousel-v3, merchandise-search-bar, recommend-me, search-bar, similar-search, slide-out-drawer, ai-search-launcher, embedded-shopping-assistant, shopping-assistant: `customizations.productCard.images.mainImage`/`.hoverImage` set to `best_product`/`best_outfit` now also works against the multisearch/recommendation/chat APIs, not just the legacy product-search-by-id API. These widgets now request the best-product/best-outfit image explicitly (`sys_attrs_to_get`) only when the product card is actually configured to show it.

<!-- END visenze-experiences-web 1.0.34 -->

## [1.0.33](https://github.com/visenze/visenze-experiences-web/compare/1.0.32...1.0.33)

<!-- BEGIN visenze-experiences-web 1.0.33 -->

### Fixed

- ai-search-launcher, embedded-shopping-assistant: When voice-provider narration of a reply fails (network, quota, outage), voice reading now automatically turns off (same as manually muting) instead of silently retrying and failing on every subsequent reply, and a "Voice narration is temporarily unavailable" toast is shown.
- ai-search-launcher, embedded-shopping-assistant: The voice-narration error toast now appears pinned to the top-right corner of the chat panel on larger screens, and as a full-width banner at the top on mobile, instead of floating above the message composer.
- ai-search-launcher, embedded-shopping-assistant: Turning voice reading off (manually, or automatically after a narration failure) while a reply was still being fetched no longer cancels the "assistant is thinking" indicator before any content has streamed in.
- ai-search-launcher, embedded-shopping-assistant: The three-dot "assistant is thinking" loading animation is now vertically centered next to the assistant avatar instead of aligned to its top.
- shopping-assistant: Voice input/output is now off by default (`customizations.chatbot.voiceEnabled: false`), consistent with ai-search-launcher and embedded-shopping-assistant.

<!-- END visenze-experiences-web 1.0.33 -->

## [1.0.32](https://github.com/visenze/visenze-experiences-web/compare/1.0.31...1.0.32)

<!-- BEGIN visenze-experiences-web 1.0.32 -->

### Removed

- embedded-shopping-assistant: Removed the "new chat" action from the full-screen header — the widget has no entry point for starting a fresh conversation, since it is always tied to the single query it was embedded with.

### Fixed

- embedded-shopping-assistant: `productCard` defaults were incorrect — `price` and `originalPrice` were hidden, and the image aspect ratio/link-open behavior didn't match what was expected. Price is now shown by default, with the correct aspect ratio and link behavior.
- embedded-shopping-assistant: The "See Results" button's text and border color were hardcoded and could not be customized; they are now configurable via `customizations.buttons.secondary` (`fontColor`/`fontColorDark`).
- embedded-shopping-assistant: Fixed a stray empty divider line appearing in the summary view after closing the full-screen chat.

<!-- END visenze-experiences-web 1.0.32 -->

## [1.0.31](https://github.com/visenze/visenze-experiences-web/compare/1.0.30...1.0.31)

<!-- BEGIN visenze-experiences-web 1.0.31 -->

### Added

- embedded-shopping-assistant: New widget providing an inline "AI Overview" experience under the search bar. On mount, it reads a query supplied by the host page (`data-query` on the placement element) and streams a compact AI-generated summary with a clamped preview; clicking "See Results" expands the widget into a full-screen AI shopping assistant built from the same shared chat components ai-search-launcher uses (`useChat`, `ChatComposer`, `ChatWindow`, `FullScreenChatContainer`, `ProductGrid`), rather than this widget's own previous chat implementation. The full-screen surface supports voice narration of replies, gated on `customizations.chatbot.voiceEnabled` and starting muted by default (`customizations.chatbot.startMuted`) until the user unmutes; a "new chat" action in the header that resets the conversation and re-runs the original query as a fresh turn; and a close action that collapses cleanly back to the pre-expansion summary view without losing the live conversation. If the host page provides no query, the widget shows a simple fallback message instead of an empty screen.
- embedded-shopping-assistant: Title, icon, and send-button colors are now configurable via `customizations.generalLayout` (`fontColor`/`fontColorDark`, `backgroundColor`/`backgroundColorDark`, `border`) and `customizations.buttons.primary` (`fontColor`/`fontColorDark`, `backgroundColor`/`backgroundColorDark`), previously hardcoded.
- (internal) Added an opt-in `hideInitialUserMessage` prop to `ChatWindow` (`src/common/components/chat/ChatWindow.tsx`) that suppresses only the first chat row when it is the user's own initial query. Used exclusively by embedded-shopping-assistant, which surfaces that same query as a separate UI element before the chat surface mounts; no other consumer of `ChatWindow` passes this prop, so its default (unset) behavior is unchanged everywhere else.

<!-- END visenze-experiences-web 1.0.31 -->

## [1.0.30](https://github.com/visenze/visenze-experiences-web/compare/1.0.29...1.0.30)

<!-- BEGIN visenze-experiences-web 1.0.30 -->

### Added

- ai-search-launcher: New widget providing a compact entry bar with up to three triggers — image search, voice search, and "Ask AI" — each independently toggleable via `customizations.launcher.cameraEntryEnabled` / `.micEntryEnabled` / `.askAiEntryEnabled` (default `true`). All three open a standalone full-screen AI shopping assistant that calls the same backend endpoint as `shopping-assistant` (`/v1/chat/shopping-assistant` on cloud, `/v1/product/multisearch/chat/shopping-assistant` on legacy) via its own independent request. The image and mic entry points show a dedicated full-screen welcome screen with a configurable greeting (`customizations.launcher.greetings.image` / `.mic` / `.ai`, additionally spoken aloud when `customizations.chatbot.voiceGreetingEnabled` is on) that stays up until the first message is sent; "Ask AI" opens straight into chat. Voice recording auto-stops after `customizations.launcher.voiceRecordingMaxDurationSeconds` (default 5s). The chat surface can render as a two-pane split layout (`customizations.chatbot.layout: 'splitlayout'`) — chat on the left, a breadcrumb trail of past searches plus a dedicated product-results pane on the right — or fall back to the standard single-column layout (`'chatlayout'`, default); split layout only engages above the mobile breakpoint and once the conversation has produced breadcrumbs/products.
- ai-search-launcher: Added `customizations.chatbot.*` (`title`, `voiceGreetingEnabled`, `startMuted`, `layout`, `inputBar` border/menu-panel/voice-recording colors, `splitLayout` pane width/divider), `customizations.launcher.*` (`voiceRecordingMaxDurationSeconds`, `greetings`, entry-point toggles, `chatCameraEnabled`), `customizations.generalLayout.border`, `customizations.buttons.icon`, `customizations.breadcrumbTrail.active` / `.inactive`, and `customizations.imageUpload.galleryColumns` configuration fields.
- (internal) Extracted the chat UI (composer, message list, product grid, full-screen container) and assistant logic (token/stream parsing, voice recording + TTS playback) out of shopping-assistant into common modules (`src/common/components/chat/`, `src/common/assistant/`) so other widgets — currently ai-search-launcher — can reuse them without depending on shopping-assistant's own component tree.

### Fixed

- shopping-assistant: Product cards now respect the configured `customizations.productCard` border (width/color/radius), which was previously ignored in this widget's chat/product grid.

<!-- END visenze-experiences-web 1.0.30 -->

## [1.0.29](https://github.com/visenze/visenze-experiences-web/compare/1.0.28...1.0.29)

<!-- BEGIN visenze-experiences-web 1.0.29 -->

### Added

- shopping-assistant: Optional voice input/output, gated on `customizations.chatbot.voiceEnabled` (new; also new `customizations.chatbot.voiceId`, `customizations.chatbot.voiceModelId`, and `customizations.chatbot.voiceSettings` with `stability`/`similarityBoost` — all fall back to the widget's built-in voice/model/settings when unset). Press-and-hold the mic button to speak — live captions appear in the input via the browser's speech recognition, and releasing sends the message. While voice reading is on, every assistant reply — to typed messages as well as voice messages, including the assistant's opening/greeting messages — is read aloud via text-to-speech, sentence-by-sentence as the reply streams in. The on-screen reply text for a narrated turn holds briefly until narration is about to start, then reveals as a typewriter in step with the audio, so text and voice feel like one synchronized stream instead of racing each other. If the voice API call fails (offline, quota, outage), narration falls back to the browser's own speech synthesis rather than going silent. While a reply is being narrated, the product card it's currently describing is marked "Now Describing" and auto-scrolled into view, backing off automatically whenever the user is scrolling manually.

### Changed

- shopping-assistant: Chat/image query endpoint on cloud domains changed from `/v1/search/chat/shopping-assistant` to `/v1/chat/shopping-assistant` (legacy-domain path is unchanged).


<!-- END visenze-experiences-web 1.0.29 -->

## [1.0.28](https://github.com/visenze/visenze-experiences-web/compare/1.0.27...1.0.28)

<!-- BEGIN visenze-experiences-web 1.0.28 -->

### Added

- recommend-me: Ported `chat_token`/`[[product_id]]` token processing from shopping-assistant (`stripTokensForDisplay`, `resolveProducts`), including live display of the streamed recommendation message.
- recommend-me: Added accessibility support ported from shopping-assistant — focus-visible outlines on interactive buttons, `aria-label`s on the search input and product carousel, `role='list'`/`'listitem'` and keyboard-scrollable carousel, `role='alert'` on error messages, and a live `role='status'` region announcing loading/result state to screen readers.

<!-- END visenze-experiences-web 1.0.28 -->

## [1.0.27](https://github.com/visenze/visenze-experiences-web/compare/1.0.26...1.0.27)

<!-- BEGIN visenze-experiences-web 1.0.27 -->

### Fixed

- shopping-assistant: Focus visible outline on the image-upload dropzone now shows on keyboard focus of its inner input (`focus-within`) instead of only the (non-focusable) drop area, and the drop area no longer sits in the tab order.
- shopping-assistant: Focus moves to the first newly revealed suggested-reply button when "show all" is expanded, to the chat input when the dialog opens, and back to the popup trigger button when the dialog closes.
- shopping-assistant: Chat message list now announces newly streamed messages to screen readers via `aria-live="polite"`.
- shopping-assistant: Tab-cycling through the camera drawer's controls now correctly detects focus when the widget renders inside a Shadow DOM, instead of always falling back to the first control.
- shopping-assistant: Added an accessible name to the chat dialog and `title` tooltips to icon-only buttons (new chat, close, camera controls, send message).
- shopping-assistant: Added `lang="en"` to the standalone widget demo page.
- All widgets: Popup trigger button now forwards a ref so it can receive programmatic focus.

<!-- END visenze-experiences-web 1.0.27 -->

## [1.0.26](https://github.com/visenze/visenze-experiences-web/compare/1.0.25...1.0.26)

<!-- BEGIN visenze-experiences-web 1.0.26 -->

### Changed

- Update default `chat_agent` to `shopping_closer_voice_v2` for Shopping Assistant.

<!-- END visenze-experiences-web 1.0.26 -->

## [1.0.25](https://github.com/visenze/visenze-experiences-web/compare/1.0.24...1.0.25)

<!-- BEGIN visenze-experiences-web 1.0.25 -->

### Fixed

- shopping-assistant: Added `role="log"` to the chat message list and a group label for suggested replies, and labelled the camera preview for screen readers.
- shopping-assistant: Adjusted default price and original-price text colours to meet WCAG AA (4.5:1) contrast on light backgrounds.
- All widgets: Product card link now always exposes an accessible name, with image `alt` derived from the product title.
- All widgets: Added `type="button"` to the popup trigger button to prevent unintended form submission.

<!-- END visenze-experiences-web 1.0.25 -->

## [1.0.24](https://github.com/visenze/visenze-experiences-web/compare/1.0.23...1.0.24)

<!-- BEGIN visenze-experiences-web 1.0.24 -->

### Fixed

- shopping-assistant: Improved accessibility for icon-only controls, image upload, camera drawer focus management, and localized accessible labels.
- All widgets: Localized shared product-card wishlist and find-similar accessible labels.

<!-- END visenze-experiences-web 1.0.24 -->

## [1.0.23](https://github.com/visenze/visenze-experiences-web/compare/1.0.22...1.0.23)

<!-- BEGIN visenze-experiences-web 1.0.23 -->

### Added

- Support new token format for product ID.

<!-- END visenze-experiences-web 1.0.23 -->

## [1.0.22](https://github.com/visenze/visenze-experiences-web/compare/1.0.21...1.0.22)

<!-- BEGIN visenze-experiences-web 1.0.22 -->

### Added

- Add `zh` default texts to all widgets.

<!-- END visenze-experiences-web 1.0.22 -->

## [1.0.21](https://github.com/visenze/visenze-experiences-web/compare/1.0.20...1.0.21)

<!-- BEGIN visenze-experiences-web 1.0.21 -->

### Added

- All widgets: Added `appSettings.cloud` (`'aws'` | `'azure'`) to route requests to cloud-specific domains with their updated API paths. When set, it overrides the API-provided endpoint; a manually specified endpoint still takes highest priority.
- in-page-carousel-v3, similar-search: Added `appSettings.msApiId` support to route multisearch-family requests to regular multisearch (`'1'`), complementary (`'2'`), or outfit recommendations (`'3'`). A non-blank manual override in `window.visenzeConfigs[placementId].appSettings.msApiId` takes precedence over the API-provided value.
- Widget client: Added `multisearchRouter` (msApiId-based dispatcher).

### Changed

- Widget client: Renamed `WidgetClient.multisearchByImage` to `multisearch` (direct image multisearch call).
- Upgrade visearch-javascript-sdk to 5.2.0.
- Set default endpoint to `multimodal.search.rezolve.com`

### Fixed

- (internal) Ignored generated `dist/` output in Jest test discovery.

<!-- END visenze-experiences-web 1.0.21 -->

## [1.0.20](https://github.com/visenze/visenze-experiences-web/compare/1.0.19...1.0.20) - 2025-11-07

<!-- BEGIN visenze-experiences-web 1.0.20 -->
### Updated

- All widgets: Updated brand logo
<!-- END visenze-experiences-web 1.0.20 -->

## [1.0.19](https://github.com/visenze/visenze-experiences-web/compare/1.0.18...1.0.19) - 2025-10-24

<!-- BEGIN visenze-experiences-web 1.0.19 -->
### Highlights

The following widgets are available under stable status and will follow our versioning policy:
- Merchandise search bar
- Slide-out drawer
- In-page carousel V3 (in-page carousel using `product/multisearch` endpoint)

### Changed

- camera-search: Updated camera interface to allow switching front/back camera
- All widgets: Further improved compatibility with RTL languages + updated "Powered by ViSenze" footer (not localizable) to always be LTR

### Fixed

- All widgets: Added missing default discount display and wishlist toggle icon color settings
<!-- END visenze-experiences-web 1.0.19 -->

## [1.0.18](https://github.com/visenze/visenze-experiences-web/compare/1.0.17...1.0.18) - 2025-10-21

<!-- BEGIN visenze-experiences-web 1.0.18 -->
### Added

- All widgets: Added `closeWidget` method to programmatically close popup-like widgets
- All widgets: Added configurable display for price, original price, and discount
- All widgets: Added configurations for add-to-cart button
- All widgets: Added configurations for wishlist toggle icon

### Changed

- All widgets: Improved compatibility with RTL languages by converting most `left` and `right` CSS styling to `start` and `end`

### Fixed

- All widgets: Improved accessibility for popup-like widgets by setting `aria-hidden="true"` near the dialog portal instead of the document body
<!-- END visenze-experiences-web 1.0.18 -->

## [1.0.17](https://github.com/visenze/visenze-experiences-web/compare/1.0.16...1.0.17) - - 2025-09-17

<!-- BEGIN visenze-experiences-web 1.0.17 -->
### Added

- All widgets: Send `session_init` event to ViSenze analytics on widget initialization
<!-- END visenze-experiences-web 1.0.17 -->

## [1.0.16](https://github.com/visenze/visenze-experiences-web/compare/1.0.15...1.0.16) - 2025-09-10

<!-- BEGIN visenze-experiences-web 1.0.16 -->
### Added

- camera-search: Made the "capture image with your camera" button text localized and customizable
<!-- END visenze-experiences-web 1.0.16 -->

## [1.0.15](https://github.com/visenze/visenze-experiences-web/compare/1.0.14...1.0.15) - 2025-09-05

<!-- BEGIN visenze-experiences-web 1.0.15 -->
### Highlights

The following widgets are available under stable status and will follow our versioning policy:
- In-page carousel

### Added

- camera-search: Added entry point to activate device camera directly

### Updated

- All widgets: Updated brand logo
<!-- END visenze-experiences-web 1.0.15 -->

## [1.0.14](https://github.com/visenze/visenze-experiences-web/compare/1.0.13...1.0.14) - 2025-08-20

<!-- BEGIN visenze-experiences-web 1.0.14 -->
This release fixes some interactions within shopping-assistant widget, which is still in beta status.
<!-- END visenze-experiences-web 1.0.14 -->

## [1.0.13](https://github.com/visenze/visenze-experiences-web/compare/1.0.12...1.0.13) - 2025-07-18

<!-- BEGIN visenze-experiences-web 1.0.13 -->
### Fixes

- similar-search: Fixed bug where reference image was not displayed if `data-pid` is passed but `data-url` is not
- similar-search: Fixed bug where image+text query was only passing the text if `data-pid` is used as reference
<!-- END visenze-experiences-web 1.0.13 -->

<!-- BEGIN visenze-experiences-web 1.0.12 -->
## [1.0.12](https://github.com/visenze/visenze-experiences-web/compare/1.0.11...1.0.12) - 2025-07-18

### Added

- similar-search: Supported usage of product ID instead of product image URL as the basis for search
<!-- END visenze-experiences-web 1.0.12 -->

<!-- BEGIN visenze-experiences-web 1.0.11 -->
## [1.0.11](https://github.com/visenze/visenze-experiences-web/compare/1.0.10...1.0.11) - 2025-06-19

### Added

- All widgets: Added basic translations to Polish for most displayed texts
- (internal) Added configurations and callbacks for wishlist and add-to-cart icons
<!-- END visenze-experiences-web 1.0.11 -->

<!-- BEGIN visenze-experiences-web 1.0.10 -->
## [1.0.10](https://github.com/visenze/visenze-experiences-web/compare/1.0.9...1.0.10) - 2025-06-06

### Added

- All widgets: Configuration for source of main image + on-hover image; this replaced the internal `useBestProductImages` field
- All widgets: Configuration to show alternative products instead of the main result products; this replaced the internal `useAlternatives` field

### Changed

- camera-search, similar-search: Updated the default text for the search history
- camera-search, similar-search: Removed the scroll bar in product grid for larger screen size
<!-- END visenze-experiences-web 1.0.10 -->

<!-- BEGIN visenze-experiences-web 1.0.9 -->
## [1.0.9](https://github.com/visenze/visenze-experiences-web/compare/1.0.8...1.0.9) - 2025-06-02

### Fixed

- (internal) Fixed issue where config updated during runtime are not reflected when toggling dark mode / locale
<!-- END visenze-experiences-web 1.0.9 -->

<!-- BEGIN visenze-experiences-web 1.0.8 -->
## [1.0.8](https://github.com/visenze/visenze-experiences-web/compare/1.0.7...1.0.8) - 2025-05-23

### Fixed

- more-like-this: Fixed wrong condition for adding default margin classes
- camera-search, similar-search, embedded-search-results, search-bar: Fixed search bar input not activated by enter on certain devices
- All widgets: Added missing `wigmix-product-card-price-row` selector if original price does not exist
<!-- END visenze-experiences-web 1.0.8 -->

<!-- BEGIN visenze-experiences-web 1.0.7 -->
## [1.0.7](https://github.com/visenze/visenze-experiences-web/compare/1.0.6...1.0.7) - 2025-05-19

### Added

- camera-search, similar-search, icon-triggered-grid: Font color settings for popup trigger button text if the icon is configured to use the default color

### Chore

- search-bar: Moved search bar overlay out of search input div
- embedded-search-results, search-bar: Removed internal event `wigmix_internal_search_bar_append_image`
<!-- END visenze-experiences-web 1.0.7 -->

<!-- BEGIN visenze-experiences-web 1.0.6 -->
## [1.0.6](https://github.com/visenze/visenze-experiences-web/compare/1.0.5...1.0.6) - 2025-05-14

### Added

- Widget client: New method `renderMissing` to re-render widgets only on matched selectors that has no rendered widget yet

### Changed

- camera-search, search-bar: Updated the default images shown in the gallery
<!-- END visenze-experiences-web 1.0.6 -->

<!-- BEGIN visenze-experiences-web 1.0.5 -->
## [1.0.5](https://github.com/visenze/visenze-experiences-web/compare/1.0.4...1.0.5) - 2025-04-29

### Changed

- All widgets: Updated `show_best_product_images` parameter used in recommendation API calls to `false` by default

### Chore

- All widgets: Internal update to use `results.limit` and `results.showBestProductImages` configurations to influence API call results
<!-- END visenze-experiences-web 1.0.5 -->

<!-- BEGIN visenze-experiences-web 1.0.4 -->
## [1.0.4](https://github.com/visenze/visenze-experiences-web/compare/1.0.3...1.0.4) - 2025-04-25

### Added

- All widgets: Added support for hiding decimal values in price fields
- All widgets: Added basic translations to Spanish, French, Portuguese, German, Italian, Korean, Japanese, and Thai for most displayed texts

### Fixed

- Fixed bug where parameters specified in `searchSettings` were unable to override certain parameters when using recommendations API.

### Changed

- camera-search, similar-search, icon-triggered-grid: Updated popup trigger buttons to support combination of icon and text and use `button` instead of `div`
- similar-search, icon-triggered-grid: Updated popup trigger buttons to have white background by default
- camera-search, similar-search, embedded-search-results: Updated find similar buttons to use `button` instead of `div`
<!-- END visenze-experiences-web 1.0.4 -->

<!-- BEGIN visenze-experiences-web 1.0.3 -->
## [1.0.3](https://github.com/visenze/visenze-experiences-web/compare/1.0.2...1.0.3) - 2025-04-11

### Changed

- embedded-search-results: Display the different detected boxes for initial image query
<!-- END visenze-experiences-web 1.0.3 -->

<!-- BEGIN visenze-experiences-web 1.0.2 -->
## [1.0.2](https://github.com/visenze/visenze-experiences-web/compare/1.0.1...1.0.2) - 2025-03-26

### Fixed

- embedded-search-results: Fixed bug where navigating to the next page via infinite scrolling would cause facet filtering to use the wrong page number
- more-like-this: Fixed product slider horizontal margin settings not taking effect

### Changed

- All widgets: Updated default product card image aspect ratio to `2 / 3`
- All widgets: Updated product card image fitting behavior from `contain` to `cover` 
- camera-search, similar-search, search-bar: Standardized general modal layout
- camera-search, search-bar: Larger dropzone for uploading images
- search-bar: Displayed "Powered by ViSenze" logo by default on the upload modal footer
- shop-the-look: Reduced reference image size
- shop-the-look: Added slight opacity to product grid background in mobile view
- more-like-this, shop-the-look: Updated product slider to align left by default

### Removed

- camera-search: Removed "use camera" button

### Chore

- Added more unit tests for camera-search, similar-search, and embedded-search-results
<!-- END visenze-experiences-web 1.0.2 -->

<!-- BEGIN visenze-experiences-web 1.0.1 -->
## [1.0.1](https://github.com/visenze/visenze-experiences-web/compare/1.0.0...1.0.1) - 2025-03-11

### Highlights

The following widgets are available under stable status and will follow our versioning policy:
- Search bar
- Embedded search results
<!-- END visenze-experiences-web 1.0.1 -->

<!-- BEGIN visenze-experiences-web 1.0.0 -->
## 1.0.0 - 2025-02-28

### Highlights

This is the initial full release of ViSenze web widgets.

The following widgets are available under stable status and will follow our versioning policy:
- Camera search
- Similar search
- More like this (carousel of products)
- Shop the look (carousel of products with reference image)
- Embedded grid (grid of products)
- Shoppable lookbook (grid of products with reference image)
- Icon-triggered grid
<!-- END visenze-experiences-web 1.0.0 -->

[unreleased]: https://github.com/visenze/visenze-experiences-web/compare/1.0.1...develop
