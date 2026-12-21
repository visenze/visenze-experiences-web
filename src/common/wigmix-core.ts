import type { Root } from 'react-dom/client';
import type { ProductSearchResponse, ViSearchClient } from 'visearch-javascript-sdk';
import type { LanguagePack } from './locales/locale';
import type { Cloud } from './types/cloud';
import type { ErrorHandler, SuccessHandler } from './types/function';
import type { SearchImage, SearchImageOrPid } from './types/image';

export type Primitive = boolean | string | number;

export type WidgetRenderStatus = 'UNRENDERED' | 'HIDDEN' | 'RENDERED';

export type ProductCardIconPosition = 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right';

export enum WidgetType {
  CAMERA_SEARCH = 'camera_search',
  SIMILAR_SEARCH = 'similar_search',
  SHOPPING_ASSISTANT = 'shopping_assistant',
  RECOMMEND_ME = 'recommend_me',
  MORE_LIKE_THIS = 'more_like_this',
  SHOP_THE_LOOK = 'shop_the_look',
  SHOP_THE_LOOK_V2 = 'shop_the_look_v2',
  EMBEDDED_GRID = 'embedded_grid',
  SHOPPABLE_LOOKBOOK = 'shoppable_lookbook',
  SHOPPABLE_GALLERY = 'shoppable_gallery',
  ICON_TRIGGERED_GRID = 'icon_triggered_grid',
  SEARCH_BAR = 'search_bar',
  MERCHANDISE_SEARCH_BAR = 'merchandise_search_bar',
  EMBEDDED_SEARCH_RESULTS = 'embedded_search_results',
  IN_PAGE_CAROUSEL = 'in_page_carousel',
  SLIDE_OUT_DRAWER = 'slide_out_drawer',
  BUY_THE_LOOK = 'buy_the_look',
  IN_PAGE_CAROUSEL_V3 = 'in_page_carousel_v3',
  EMBEDDED_SHOPPING_ASSISTANT = 'embedded_shopping_assistant',
  AI_SEARCH_LAUNCHER = 'ai_search_launcher',
  AI_ASSISTANT = 'ai_assistant',
}

export enum WidgetErrorState {
  GENERIC_ERROR = 'generic_error',
}

/**
 * Client for programmatic access to Rezolve widgets.
 */
export interface WidgetClient {
  /**
   * Widget type.
   *
   * @since 1.0.0
   */
  widgetType: string;
  /**
   * Widget version.
   *
   * @since 1.0.0
   */
  widgetVersion: string;
  /**
   * Widget placement ID.
   *
   * @since 1.0.0
   */
  placementId: string | number;
  /**
   * Indicates whether this placement is using preset code or custom code.
   *
   * @internal
   *
   * @since 1.0.2
   */
  isCustomScript: boolean;
  /**
   * Gets the query ID of the API call that results in the last click event.
   *
   * @since 1.0.0
   */
  getLastClickQueryId: () => string;
  /**
   * Gets the last API call query ID.
   *
   * @since 1.0.0
   */
  getLastQueryId: () => Promise<string>;
  /**
   * Gets the last successful search tracking metadata.
   *
   * @since 1.0.0
   */
  getLastTrackingMeta: () => Record<string, Primitive> | undefined;
  /**
   * Gets last reference ID or product ID used for search/recommendations.
   *
   * @since 1.0.0
   */
  getLastReference: () => any;
  /**
   * Returns the rendering status of the widget.
   *
   * The return value will be one of the following:
   * - UNRENDERED: Widget is not rendered anywhere in the page.
   *   Most likely, it is because the reference element cannot be found.
   * - HIDDEN: Widget was rendered in the page but is currently hidden.
   * - RENDERED: Widget is rendered in the page and is currently shown.
   *   If a widget with this status is not visible in the page,
   *   it is likely that one of the following has occurred:
   *   - The widget is placed under a reference element that is not visible in the page.
   *   - There are some styling rules in the page that prevents the widget from being visible.
   *   - The widget has been removed from view by other scripts in the page, or by navigation in SPAs.
   *
   * @since 1.0.0
   */
  getRenderStatus: () => WidgetRenderStatus;
  /**
   * Sends an event to Rezolve Analytics.
   *
   * @param action Action name
   * @param params Query parameters
   * @param callback Callback to be executed upon event sent success
   * @param failure Callback to be executed upon event sent failure
   *
   * @example
   * ```ts
   * // Sends an add to cart event.
   * widgetClient.sendEvent('add_to_cart', { pid: 'my_product_id' });
   * ```
   *
   * @since 1.0.0
   */
  sendEvent: (
    action: string,
    params: Record<string, any>,
    callback?: SuccessHandler,
    failure?: ErrorHandler,
  ) => Promise<void>;
  /**
   * Sends a list of events to Rezolve Analytics.
   *
   * @param action Action name
   * @param params List of query parameters for events
   * @param callback Callback to be executed upon event sent success
   * @param failure Callback to be executed upon event sent failure
   *
   * @example
   * ```ts
   * // Sends transaction batch events
   * widgetClient.sendEvents('transaction', [
   *   { pid: 'my_product_id', value: 50 },
   *   { pid: 'my_product_id_2', value: 100 },
   * ]);
   * ```
   *
   * @since 1.0.0
   */
  sendEvents: (
    action: string,
    events: Record<string, string>[],
    callback?: SuccessHandler,
    failure?: ErrorHandler,
  ) => Promise<void>;
  /**
   * ViSearch client, as defined in Rezolve JavaScript SDK.
   *
   * @since 1.0.0
   */
  visearch: ViSearchClient;
  /**
   * Sets tracking metadata from the last search result.
   *
   * @internal
   *
   * @since 1.0.0
   */
  setLastTrackingMeta: (metadata: Record<string, Primitive> | undefined) => void;
  /**
   * Sets the render roots for the widget.
   *
   * @internal
   *
   * @since 1.0.0
   */
  setRenderRoots: (roots: Root[]) => void;
  /**
   * Gets the render roots of the widget.
   *
   * @internal
   *
   * @since 1.0.0
   */
  getRenderRoots: () => Root[];
  /**
   * Marks the widget as rendered or unrendered.
   *
   * @internal
   *
   * @since 1.0.0
   */
  markAsRendered: (isRendered: boolean) => void;
  /**
   * Search by product ID; also known as recommendations.
   *
   * @param pid Product ID
   * @param params Query parameters to be used for searching
   * @param handleSuccess Callback to be executed upon search success
   * @param handleError Callback to be executed upon search failure
   *
   * @since 1.0.0
   */
  searchById: (
    pid: string,
    params: Record<string, any>,
    handleSuccess: SuccessHandler,
    handleError: ErrorHandler,
  ) => void;
  /**
   * Multisearch by product image.
   *
   * @param params Query parameters to be used for searching
   * @param handleSuccess Callback to be executed upon search success
   * @param handleError Callback to be executed upon search failure
   *
   * @since 1.0.0
   */
  multisearch: (params: Record<string, any>, handleSuccess: SuccessHandler, handleError: ErrorHandler) => void;
  /**
   * Multisearch dispatch that routes to the multisearch / complementary / outfit-recommendations
   * API based on `appSettings.msApiId`.
   *
   * @param params Query parameters to be used for searching
   * @param handleSuccess Callback to be executed upon search success
   * @param handleError Callback to be executed upon search failure
   *
   * @since 1.0.21
   */
  multisearchRouter: (params: Record<string, any>, handleSuccess: SuccessHandler, handleError: ErrorHandler) => void;
  /**
   * Multisearch complementary suggestions.
   *
   * @param params Query parameters to be used for searching
   * @param handleSuccess Callback to be executed upon search success
   * @param handleError Callback to be executed upon search failure
   *
   * @since 1.0.18
   */
  multisearchComplementary: (params: Record<string, any>, handleSuccess: SuccessHandler, handleError: ErrorHandler) => void;
  /**
   * Multisearch outfit recommendations.
   *
   * @param params Query parameters to be used for searching
   * @param handleSuccess Callback to be executed upon search success
   * @param handleError Callback to be executed upon search failure
   *
   * @since 1.0.18
   */
  multisearchOutfitRecommendations: (params: Record<string, any>, handleSuccess: SuccessHandler, handleError: ErrorHandler) => void;
  /**
   * Multisearch autocomplete.
   *
   * @param params Query parameters to be used for searching
   * @param handleSuccess Callback to be executed upon search success
   * @param handleError Callback to be executed upon search failure
   *
   * @since 1.0.0
   */
  multisearchAutocomplete: (
    params: Record<string, any>,
    handleSuccess: SuccessHandler,
    handleError: ErrorHandler,
  ) => void;
  /**
   * Triggers rendering for the widgets, including all of existing, already rendered widgets.
   *
   * For recommendations widget, this will also trigger a new call to Rezolve API.
   *
   * @param selector (optional) New selector to render the widget on
   *
   * @since 1.0.0
   */
  rerender: (selector?: string) => void;
  /**
   * Triggers rendering for the widgets that are not present in the designated selectors,
   * typically when the selectors are dynamically added to the page.
   *
   * For recommendations widget, this will also trigger a new call to Rezolve API.
   *
   * @since 1.0.6
   */
  renderMissing: () => void;
  /**
   * Opens the widget popup; applicable only for widget types that have popup behavior.
   *
   * @param id Identifier to differentiate widgets that are rendered over multiple selectors
   *
   * @since 1.0.0
   */
  openWidget: (id: string) => void;
  /**
   * @internal
   *
   * @since 1.0.0
   */
  registerWidgetOpener: (fn: (id: string, bypassIdCheck: boolean) => void) => void;
  /**
   * Closes the widget popup; applicable only for widget types that have popup behavior.
   *
   * @since 1.0.18
   */
  closeWidget: () => void;
  /**
   * @internal
   *
   * @since 1.0.18
   */
  registerWidgetCloser: (fn: () => void) => void;
  /**
   * Hides the widget from view.
   *
   * @since 1.0.0
   */
  hideWidget: () => void;
  /**
   * Destroys the widget object and reference.
   *
   * @since 1.0.0
   */
  disposeWidget: () => void;
  /**
   * Toggles dark mode on/off.
   *
   * @since 1.0.0
   */
  toggleDarkMode: () => void;
  /**
   * @internal
   *
   * @since 1.0.0
   */
  registerDarkModeToggler: (fn: () => void) => void;
  /**
   * Updates the widget config.
   *
   * @param configOverride The new configuration object
   * @param isPartial Indicates whether to apply the config partially (patching) or fully (replacing)
   *
   * @internal
   *
   * @since 1.0.0
   */
  updateConfig: (configOverride: WidgetConfig, isPartial: boolean) => void;
  /**
   * @internal
   *
   * @since 1.0.0
   */
  registerConfigUpdater: (fn: (configOverride: WidgetConfig, isPartial: boolean) => void) => void;
  /**
   * Updates the widget locale.
   *
   * @param locale The new locale
   *
   * @since 1.0.1
   */
  updateLocale: (locale: string) => void;
  /**
   * @internal
   *
   * @since 1.0.1
   */
  registerLocaleUpdater: (fn: (locale: string) => void) => void;
  /**
   * @internal
   *
   * @since 1.0.0
   */
  forceErrorState: (errorState: WidgetErrorState, errorMessage?: string) => void;
  /**
   * Sends a chat message; applicable only for widget types that have chatbox-like interface.
   * Passing `{ pid, product: { title, imageUrl } }` as `image` also draws a reference-product card above
   * the message (see `customizations.chatbot.productReference`); `product` is optional and never sent to the backend.
   *
   * @since 1.0.14
   */
  sendChatMessage: (message: string, image?: SearchImageOrPid) => void;
  /**
   * Opens the chat with a message from the assistant (not the user) and, optionally, a list of
   * clickable next-step replies; applicable only for widget types that have chatbox-like
   * interface. By default the message is appended to the existing conversation — pass
   * `{ newChat: true }` to start a completely new chat instead.
   *
   * @since 1.0.37
   */
  openWithMessage: (message: string, nextSteps?: string[], options?: { newChat?: boolean }) => void;
  /**
   * Describes the docked assistant right now, for checking a docked-mode setup from the browser console. Returns
   * `{ dockedActive: false }` when no docked panel is open (or the widget has no docked mode).
   *
   * @since 1.0.43
   */
  inspectDocked: () => DockInspection;
}

/**
 * What `WidgetClient.inspectDocked()` reports.
 *
 * @since 1.0.43
 */
export interface DockInspection {
  /** Whether the assistant is open as a docked panel (not the modal). */
  dockedActive: boolean;
  /** The navigation mode in effect (`customizations.popup.dockedNavigation`). */
  mode?: DockedNavigationMode;
  /** `pushed`: the page was offset to make room. `overlay`: the panel sits over the page. */
  layout?: 'pushed' | 'overlay';
  /** The configured `customizations.popup.pushSelector`, if any. */
  pushSelector?: string;
  /** Whether `pushSelector` matches an element on the page (true when none is configured). */
  pushSelectorMatched?: boolean;
  /** Whether the page offset is currently applied. */
  offsetHolding?: boolean;
  /** Configuration problems that leave the chosen mode without effect. */
  warnings?: string[];
}

type ViewportType = 'mobile' | 'tablet' | 'desktop';

type ProductCardImageSrc = 'main' | 'best_product' | 'best_outfit' | 'additional';

/**
 * A URL-based image with accompanying label.
 *
 * @since 1.0.0
 */
interface ImageWithLabel {
  /**
   * URL source of the image.
   *
   * @since 1.0.0
   */
  url: string;
  /**
   * Label of the image.
   *
   * @since 1.0.0
   */
  label: string;
}

/**
 * A colorable icon.
 *
 * @since 1.0.0
 */
export interface Icon {
  /**
   * URL source of the icon.
   *
   * @since 1.0.0
   */
  url?: string;
  /**
   * Color of the icon.
   *
   * @since 1.0.0
   */
  color: string;
  /**
   * Color of the icon in dark mode.
   *
   * @since 1.0.0
   */
  colorDark: string;
}

/**
 * A colorable icon with a colorable background.
 */
interface IconWithBackground extends Icon {
  /**
   * Background color of the icon.
   *
   * @since 1.0.0
   */
  backgroundColor: string;
  /**
   * Background color of the icon in dark mode.
   *
   * @since 1.0.0
   */
  backgroundColorDark: string;
}

/**
 * A minimalistic font settings.
 *
 * @since 1.0.0
 */
interface Font {
  /**
   * Font size in px.
   *
   * @since 1.0.0
   */
  size: number;
  /**
   * Font weight.
   *
   * @since 1.0.0
   */
  weight: number;
}

/**
 * Font settings for different viewports.
 *
 * @since 1.0.0
 */
export type MultiViewportFont = {
  [V in ViewportType]: Font;
};

/**
 * A text that can be hidden.
 *
 * @since 1.0.0
 */
interface HideableText {
  /**
   * Font settings.
   *
   * @since 1.0.0
   */
  font: MultiViewportFont;
  /**
   * Whether to show the text.
   *
   * @since 1.0.0
   */
  show: boolean;
}

/**
 * A text taken from field source that can be hidden.
 *
 * @since 1.0.0
 */
interface HideableField extends HideableText {
  /**
   * Field source of the displayed text.
   *
   * @since 1.0.0
   */
  fieldSource: string;
}

/**
 * An interface (roughly speaking: a bounded area) that has a defined color set.
 *
 * @since 1.0.0
 */
export interface ColoredInterface {
  /**
   * Font color of the interface.
   *
   * @since 1.0.0
   */
  fontColor: string;
  /**
   * Font color of the interface in dark mode.
   *
   * @since 1.0.0
   */
  fontColorDark: string;
  /**
   * Background color of the interface.
   *
   * @since 1.0.0
   */
  backgroundColor: string;
  /**
   * Background color of the interface in dark mode.
   *
   * @since 1.0.0
   */
  backgroundColorDark: string;
}

/**
 * Border settings.
 *
 * @since 1.0.12
 */
export interface Border {
  /**
   * Width (thickness) of the border.
   *
   * @since 1.0.12
   */
  width: number;
  /**
   * Color of the border.
   *
   * @since 1.0.12
   */
  color: string;
  /**
   * Color of the border in dark mode.
   *
   * @since 1.0.12
   */
  colorDark: string;
  /**
   * Radius of the border. Optional since 1.0.30, when this interface started being reused for
   * border settings that have no corner-radius concept (e.g. a divider).
   *
   * @since 1.0.12
   */
  radius?: number;
}

/**
 * Voice synthesis tuning settings, forwarded as-is to the speech synthesis proxy. Shared by every
 * per-widget voice config block (e.g. `chatbot.voiceSettings`, `chat.voiceSettings`).
 *
 * @since 1.0.29
 */
export interface VoiceSettings {
  /** Voice stability, 0-1. */
  stability?: number;
  /** Voice similarity boost, 0-1. */
  similarityBoost?: number;
}

/**
 * An interface for a trending product (will be changed when API is integrated)
 *
 * @internal
 *
 * @since 1.0.6
 */
export interface TrendingProduct {
  /**
   * product ID of the interface.
   *
   * @since 1.0.6
   */
  productId: string;
  /**
   * product URL of the interface.
   *
   * @since 1.0.6
   */
  productUrl: string;
  /**
   * image URL of the interface.
   *
   * @since 1.0.6
   */
  imUrl: string;
  /**
   * price object of product of the interface.
   *
   * @since 1.0.6
   */
  price: {
    /**
     * type of currency of the interface.
     *
     * @since 1.0.6
     */
    currency: string;
    /**
     * price amount of the interface.
     *
     * @since 1.0.6
     */
    value: number;
  };
  /**
   * title of product of the interface.
   *
   * @since 1.0.6
   */
  title: string;
}

/**
 * Configuration for Rezolve widgets.
 */
/**
 * How an add-to-cart option field is rendered. `NONE` disables the field.
 *
 * - CAROUSEL: horizontally scrollable row of values (suited to numeric values such as shoe sizes)
 * - RADIO: radio buttons (suited to short lists; more than 3 values fall back to DROPDOWN)
 * - DROPDOWN: drop-down list
 *
 * @since 1.0.41
 */
export type AddToCartOptionLayout = 'NONE' | 'CAROUSEL' | 'RADIO' | 'DROPDOWN';

/**
 * One add-to-cart option field.
 *
 * @since 1.0.41
 */
export interface AddToCartOptionField {
  /**
   * Key in `displaySettings.productDetails` (e.g. `sizes`, `colors`) or a raw catalog field name.
   * Resolved as `productDetails[field] || field`. The product's value for it is an array of values, or a single value (used as is, never split).
   *
   * @since 1.0.41
   */
  field: string;
  /**
   * How the field is rendered. `NONE` means the field is ignored (not shown, not mandatory, not sent).
   *
   * @since 1.0.41
   */
  layout: AddToCartOptionLayout;
  /**
   * Label shown above the field. Falls back to `field`.
   *
   * @since 1.0.41
   */
  label?: string;
  /**
   * Key used for this field's value in the `selectedOptions` callback argument. Falls back to `field`.
   * Use it when the cart / vendor hook expects a different name than the catalog field.
   *
   * @since 1.0.41
   */
  callbackKey?: string;
}

/**
 * Configuration for the add-to-cart options.
 *
 * @since 1.0.41
 */
export interface AddToCartOptions {
  /**
   * Whether the add-to-cart options are enabled.
   *
   * @since 1.0.41
   */
  enable: boolean;
  /**
   * The option fields, in display order. Every field whose layout is not `NONE` is mandatory.
   *
   * @since 1.0.41
   */
  fields: AddToCartOptionField[];
}

/**
 * How the docked shopping assistant handles a link the visitor follows (product card or chat link).
 *
 * @since 1.0.43
 */
export type DockedNavigationMode = 'reload' | 'callback' | 'newtab';

/**
 * Where a navigation request came from.
 *
 * @since 1.0.43
 */
export type NavigateSource = 'product-card' | 'chat-link';

/**
 * What `callbacks.onNavigate` receives when the visitor follows a link.
 *
 * @since 1.0.43
 */
export interface NavigateRequest {
  /** The destination, already decorated with tracking parameters. */
  url: string;
  source: NavigateSource;
  /** The product that was clicked. Only set for `source: 'product-card'`. */
  product?: Record<string, any>;
  /** Tracking metadata of the click. Only set for `source: 'product-card'`. */
  trackingMeta?: Record<string, any>;
  event: MouseEvent;
}

export interface WidgetConfig {
  /**
   * Search/Recommendation API- and tracking-related settings.
   *
   * @since 1.0.0
   */
  appSettings: {
    /**
     * Rezolve app key; obtainable from Discovery Suite console.
     *
     * @internal This value is expected to be set automatically by Rezolve widget initialization API.
     *
     * @since 1.0.0
     */
    appKey: string;
    /**
     * Rezolve placement ID; obtainable from Discovery Suite console.
     *
     * @internal This value is expected to be set automatically by Rezolve widget initialization API.
     *
     * @since 1.0.0
     */
    placementId: string | number;
    /**
     * (optional) Rezolve strategy ID; obtainable from Discovery Suite console.
     *
     * @since 1.0.0
     */
    strategyId?: string | number;
    /**
     * (optional) UID used to override Rezolve tracking parameter.
     *
     * @since 1.0.0
     */
    uid?: string;
    /**
     * If true, the widget will push result_load event to GTM (Google Tag Manager) objects.
     *
     * @since 1.0.0
     */
    gtmTracking?: boolean;
    /**
     * Rezolve search/recommendations API endpoint.
     *
     * @internal This value is expected to be set automatically by Rezolve widget initialization API.
     *
     * @since 1.0.0
     */
    endpoint?: string;
    /**
     * (optional) Cloud deployment target. Set to 'aws' or 'azure' to route requests to the
     * cloud-specific domains with their updated API paths. When set, it overrides the API-provided
     * `endpoint` — but a manually specified endpoint (via window.visenzeConfigs) still wins.
     *
     * @internal This value is expected to be set automatically by Rezolve widget initialization API.
     *
     * @since 1.0.21
     */
    cloud?: Cloud;
    /**
     * (optional) Multi-search family API selector. Chooses which API the multisearch-based widgets
     * call: 1 = multisearch, 2 = complementary, 3 = outfit-recommendations. Blank or unrecognized
     * values fall back to multisearch. Injected as a string by the widget-init backend.
     *
     * @internal This value is expected to be set automatically by Rezolve widget initialization API.
     *
     * @since 1.0.21
     */
    msApiId?: string | number;
    /**
     * (optional) Default entry point rendered for elements without a `data-entry` attribute:
     * `basic` | `prompt-box` | `launcher` | `embedded`. Only used by the `ai_assistant` widget. Precedence:
     * `data-entry` attribute > `window.visenzeConfigs[placementId].appSettings.entry` > this value >
     * `basic`.
     *
     * @since 1.0.41
     */
    entry?: string;
    /**
     * Dimensions of the image to be considered for the algorithm.
     *
     * The ViSearch SDK by default resize image uploaded to 512x512;
     * on larger image with very fine details, this downsizing may cause some loss of details
     * resulting in algorithm not being able to process the image to the best of its capabilities.
     *
     * @since 1.0.0
     */
    resizeSettings?: {
      /**
       * Maximum resize width of the image.
       *
       * @since 1.0.0
       */
      maxWidth: number;
      /**
       * Maximum resize height of the image.
       *
       * @since 1.0.0
       */
      maxHeight: number;
    };
  };
  /**
   * Display-related settings.
   *
   * This field is defined for backward-compatibility with legacy widgets.
   * All the look-and-feel customizations have been moved to a separate field.
   *
   * @since 1.0.0
   */
  displaySettings: {
    /**
     * CSS selector on which the widget will be rendered on.
     *
     * @internal This value is expected to be set automatically by Rezolve widget initialization API.
     *
     * @since 1.0.0
     */
    cssSelector: string;
    /**
     * Field mapping for product card. The fields are based on the schema of the Discovery Suite catalog.
     *
     * @internal This value is expected to be set automatically by Rezolve widget initialization API.
     *
     * @since 1.0.0
     */
    productDetails: Record<string, string>;
  };
  /**
   * Additional key-value parameters that will be sent to Rezolve search/recommendation APIs.
   *
   * @since 1.0.0
   */
  searchSettings: Record<string, any>;
  /**
   * Additional key-value parameters that will be sent to Rezolve analytics API.
   *
   * @since 1.0.0
   */
  trackingSettings: Record<string, any>;
  /**
   * Localization- and internationalization-related settings.
   *
   * @since 1.0.0
   */
  languageSettings: {
    /**
     * Locale to be used by the widget.
     *
     * This will override the locale set in the customization object.
     *
     * @since 1.0.0
     */
    locale: string;
    /**
     * Currency to be used by the widget.
     *
     * This will override the currency set in the customization object,
     * but will not override the currency from the product metadata.
     *
     * @since 1.0.0
     */
    currency: string;
  };
  /**
   * Callbacks settings.
   *
   * @since 1.0.0
   */
  callbacks: {
    /**
     * Pre-processes API response before being passed further down into the components.
     * The modification is expected to happen in-place.
     *
     * The callback will be applied uniformly to all API responses regardless of the exact method being called.
     * If different processing is required for different API methods, the field `method` of the response
     * can be used to differentiate:
     * ```ts
     * preprocessResponse: (resp) => {
     *   if (resp.method === 'product/multisearch') {
     *     // preprocess multisearch API response
     *   } else if (resp.method === 'product/recommendations') {
     *     // preprocess recommendations API response
     *   }
     *   // etc.
     * },
     * ```
     *
     * @param resp The original API response.
     *
     * @since 1.0.0
     */
    preprocessResponse?: (resp: ProductSearchResponse) => void;
    /**
     * Fires whenever an event is sent to Rezolve Analytics (precisely: when `sendEvent` is called).
     *
     * @param action The action that is being recorded
     * @param params The attached metadata related to the action
     *
     * @since 1.0.0
     */
    trackingCallback?: (action: string, params: Record<string, any>) => void;
    /**
     * Fires whenever a product card is clicked on.
     *
     * If this function is defined, clicking on the product will not redirect to the product URL.
     * If such behavior is still needed, the following callback function can be used:
     * ```ts
     * onProductClick: (productDetails, trackingMeta, productUrl) => {
     *   // ... enter custom behavior ...
     *
     *   window.open(productUrl); // this line restores the redirect behavior
     * },
     * ```
     *
     * @param productDetails The details of the product
     * @param trackingMeta Relevant metadata attached to the action
     * @param productUrl The URL of the product
     *
     * @since 1.0.0
     */
    onProductClick?: (productDetails: Record<string, any>, trackingMeta: Record<string, any>, productUrl: string) => void;
    /**
     * Fires when the visitor follows a link in the docked shopping assistant, so the host page can handle the
     * navigation itself (for example with its client-side router) and keep the assistant docked.
     *
     * Only called when `customizations.popup.dockedNavigation` is `'callback'` and the panel is docked.
     * Tracking events are always sent first. Cmd/ctrl/shift/alt clicks and non-primary clicks never reach this
     * callback, so they keep opening a new tab as usual.
     *
     * Return exactly `true` to claim the navigation; the widget then does nothing further. Any other return value
     * (including nothing), or a throw, lets the browser navigate normally. This means a handler that calls
     * `router.push(url)` MUST `return true;`, or the visitor navigates twice. The return value is read synchronously,
     * so do any async work after returning.
     *
     * For product cards, `callbacks.onProductClick` still takes precedence when it is defined.
     *
     * ```ts
     * onNavigate: ({ url }) => {
     *   router.push(url);
     *   return true;
     * },
     * ```
     *
     * @since 1.0.43
     */
    // `void` so a handler that returns nothing type-checks; only an exact `true` claims the navigation.
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type
    onNavigate?: (request: NavigateRequest) => boolean | void;
    /**
     * Fires whenever response from a search/recommendation API result is returned.
     *
     * If `preprocessResponse` is defined, the `resp` parameter of this callback will be the object
     * AFTER the pre-processing has been applied.
     *
     * The callback will be applied uniformly to all API responses regardless of the exact method being called.
     * If different processing is required for different API methods, the field `method` of the response
     * can be used to differentiate:
     * ```ts
     * onSearchCallback: (resp) => {
     *   if (resp.method === 'product/multisearch') {
     *     // preprocess multisearch API response
     *   } else if (resp.method === 'product/recommendations') {
     *     // preprocess recommendations API response
     *   }
     *   // etc.
     * },
     * ```
     *
     * @param resp Response from Rezolve search/recommendation API
     *
     * @since 1.0.0
     */
    onSearchCallback?: (resp: ProductSearchResponse) => void;
    /**
     * Fires when there is an input change within the search bar (when exists),
     * such as clicking enter in search bar, selecting an autocomplete option, or uploading a new image.
     *
     * @param text Text query of the search bar
     * @param image Image query of the search bar
     *
     * @since 1.0.0
     */
    onSearchBarInput?: (text: string | undefined, image: SearchImage | undefined) => void;
    /**
     * Fires an event that indicates that a product should be added to or removed from wishlist.
     *
     * If defined, the callback should return whether the operation succeeds,
     * and the icon shall be toggled only if the operation returns true.
     *
     * @param add True if the intention is to add to wishlist, false if the intention is to remove from wishlist
     * @param pid The product ID
     * @param productDetails (optional) Additional details of the product
     *
     * @since 1.0.18
     */
    onAddToWishlistToggle?: (add: boolean, pid: string, productDetails?: Record<string, any>) => boolean | Promise<boolean>;
    /**
     * Fires an event that indicates that a product should be added to or removed from cart.
     *
     * If defined, the callback should return whether the operation succeeds.
     *
     * The first parameter is left empty on purpose.
     *
     * @param pid The product ID
     * @param productDetails (optional) Additional details of the product
     * @param selectedOptions (optional) Values the shopper chose in the add-to-cart options panel, keyed by each
     * field's `callbackKey` (or `field` when unset). Only passed when `customizations.productCard.addToCart.options`
     * is enabled and at least one option was shown. Available since 1.0.41.
     *
     * @since 1.0.18
     */
    onAddToCartToggle?: (_: boolean, pid: string, productDetails?: Record<string, any>, selectedOptions?: Record<string, string>) => boolean | Promise<boolean>;
    /**
     * Fires an event that indicates that a "find similar" request is sent to the widget.
     *
     * Some widget types internally define the action done after a "find similar" request is received.
     * If such default behavior is not desired, you can define this callback with an operation
     * that returns false, such as:
     * ```ts
     * onFindSimilar: (product) => {
     *   // ... enter custom behavior ...
     *
     *   return false; // This line prevents the internal onFindSimilar behavior from firing
     * },
     * ```
     *
     * @param image The image used as the basis for "finding similar"
     *
     * @internal
     *
     * @since 1.0.15
     */
    onFindSimilar?: (image: SearchImageOrPid) => boolean | Promise<boolean>;
    /**
     * Fires whenever the widget popup opens, whether from its own trigger button or programmatically
     * (`openWidget`, `sendChatMessage`, `openWithMessage`). Does not fire again while the popup is already open.
     *
     * Useful for the page's own analytics, or when several popup widgets are on the same page,
     * to close the others so only one is open at a time:
     * ```ts
     * onWidgetOpen: (placementId) => {
     *   Object.entries(window.visenzeWidgets || {}).forEach(([id, widget]) => {
     *     if (id !== String(placementId)) widget.closeWidget();
     *   });
     * },
     * ```
     *
     * Currently supported by `shopping-assistant` only.
     *
     * @param placementId The placement ID of the widget that opened
     *
     * @since 1.0.42
     */
    onWidgetOpen?: (placementId: string | number) => void;
  };
  /**
   * Initial state of the widget.
   *
   * This structure is useful to preload some data into the widget.
   *
   * @since 1.0.18
   */
  initState?: {
    /**
     * Product IDs marked as already present in the wishlist.
     *
     * For products whose ID are present in this list, when they are returned in the search/recommendation results,
     * the corresponding product card will have its wishlist state initially set to true instead of false.
     *
     * @since 1.0.18
     */
    wishlistProductIds: string[];
  };
  /**
   * Widget look-and-feel customization. The values for this section is set
   * through configurations within the Discovery Suite console.
   *
   * @internal While it is technically possible to set overriding customization parameters
   * in the configuration object, it is not recommended to do such as this section
   * can and should be configured entirely from the Discovery Suite console.
   *
   * @since 1.0.0
   */
  customizations: {
    /**
     * General look-and-feel and layout.
     *
     * @since 1.0.0
     */
    generalLayout: ColoredInterface & {
      /**
       * Font family of the widget.
       *
       * @since 1.0.0
       */
      fontFamily: string;
      /**
       * Settings for heading font.
       *
       * @since 1.0.0
       */
      headingFont: MultiViewportFont;
      /**
       * Settings for body font.
       *
       * @since 1.0.0
       */
      bodyFont: MultiViewportFont;
      /**
       * Whether to show the widget title.
       *
       * @since 1.0.0
       */
      showWidgetTitle: boolean;
      /**
       * Where the widget title is placed (shop-the-look-v2 only). `above-row`: above the whole row, starting at the
       * reference image. `above-items`: above the suggested items only, aligned with the first card.
       * Any other value is treated as `above-row`.
       *
       * @default 'above-row'
       * @since 1.0.42
       */
      widgetTitlePosition?: 'above-row' | 'above-items';
      /**
       * Whether to show "Powered by Rezolve" footer in appropriate places.
       *
       * @since 1.0.0
       */
      showViSenzeLogo: boolean;
      /**
       * Whether to use dark mode theme by default.
       *
       * @since 1.0.0
       */
      darkModeDefault: boolean;
      /**
       * Border shown on outer widget chrome — e.g. the full-screen chat dialog's header
       * separator, the mic entry screen's mic button ring, and the image entry screen's upload
       * dropzone panel. Defaults to a plain neutral border when unset.
       *
       * @since 1.0.30
       */
      border?: Border;
    };
    /**
     * Settings to influence API results or how the responses are parsed.
     *
     * This section is expected to be lightweight as most of API settings should instead
     * be set through the searchSettings parameter.
     *
     * @internal
     *
     * @since 1.0.0
     */
    results?: {
      /**
       * Number of results to be returned from API.
       *
       * @internal
       *
       * @since 1.0.5
       */
      limit?: number;
    };
    /**
     * Popup-related settings. This section is relevant only for widgets that have popup behavior.
     *
     * @since 1.0.0
     */
    popup?: {
      /**
       * Popup position on the screen.
       *
       * @since 1.0.0
       */
      position: 'left' | 'center' | 'right';
      /**
       * How the popup is presented. Currently honoured only by the shopping assistant widget.
       *
       * - `modal` (default): a dimmed full-viewport overlay; the page is locked behind it.
       * - `docked`: the assistant takes a column on the `position` side (`center` is treated as `right`) and the
       *   host page stays visible, scrollable and interactive next to it. The page is resized to make room by
       *   offsetting `pushSelector` (or `<body>`) with a margin the width of the panel, so it is not covered.
       *   There is no backdrop, scroll lock or focus trap, and clicking the page does not close the panel;
       *   Escape (with focus inside the panel) and the panel's close button do.
       *
       * Fixed elements in the panel's way (headers, app shells, chat bubbles, banners) are moved aside too. After
       * opening, the widget checks that the page really made room; if not, it tries a common app wrapper, and failing
       * that leaves the page untouched and shows the panel over the page's edge (an overlay). When the window is narrower
       * than `dockedMinWindowWidth`, the modal is used instead.
       *
       * Known limit of `docked`: the page's media queries, `vw` units and `window.innerWidth` keep seeing the full
       * window width (only the browser can change that), which is why docking is kept to windows of a minimum width.
       *
       * @since 1.0.43
       */
      displayMode?: 'modal' | 'docked';
      /**
       * How links followed inside the docked assistant (product cards and chat links) are handled, so the panel can
       * stay docked while the page changes. Applies to `displayMode: 'docked'` only. Defaults to `'reload'`.
       *
       * - `reload`: links navigate normally; the assistant restores its docked state on the next page.
       * - `callback`: the widget does not navigate; it calls `callbacks.onNavigate`, so a client-side router can
       *   change the page without unmounting the assistant.
       * - `newtab`: links open in a new tab and the assistant's page is never left.
       *
       * @since 1.0.43
       */
      dockedNavigation?: DockedNavigationMode;
      /**
       * Width of the docked panel. Applies to `displayMode: 'docked'` only. Defaults to 380 (px).
       *
       * A number is pixels (`320`); a string is a share of the window width (`'20%'`) or pixels (`'320px'`), worked out
       * from the current window width as it changes. To set it per device, give an object keyed by `desktop`, `tablet`
       * and `mobile` (the widget's `breakpoints`); a device left out uses the `desktop` value, then the default.
       * Example: `{ desktop: 380, tablet: '30%' }`. The panel always keeps this width; see `dockedMinWindowWidth` for
       * when it is used at all.
       *
       * @since 1.0.43
       */
      dockedPanelWidth?: number | string | Partial<Record<'mobile' | 'tablet' | 'desktop', number | string>>;
      /**
       * CSS selector of the page container to offset so the docked panel does not cover it, e.g. `#page` or
       * `main.site-wrapper`. Applies to `displayMode: 'docked'` only. Optional: when unset, `<body>` is offset, and if
       * that does not make clean room a common app wrapper (`#__next`, `#root`, `#app`, `main`, ...) is tried. Set it
       * only when the site's layout hangs off a wrapper those don't cover. If it matches nothing, the page is left
       * untouched and the panel sits over its edge.
       *
       * @since 1.0.43
       */
      pushSelector?: string;
      /**
       * Smallest window width, in pixels, in which the docked panel is used; in narrower windows the modal is used
       * instead. Applies to `displayMode: 'docked'` only. Defaults to 700. The panel keeps the width set by
       * `dockedPanelWidth` and the page gets the rest of the window, so it is worth checking the result at the narrowest
       * window you allow (for example 700 minus a 220px panel leaves the page 480px). The page's own media queries
       * keep seeing the full window width, which is why a very small value can squeeze pages that expect more room.
       * A panel that would leave the page under 320px is never docked.
       *
       * @since 1.0.43
       */
      dockedMinWindowWidth?: number;
      /**
       * Stacking order (`z-index`) of the docked panel. Applies to `displayMode: 'docked'` only. Defaults to 13000,
       * the same as the modal. Raise it if the site's own header or menus draw over the panel; keep it below the
       * site's cookie-consent dialogs so those stay clickable.
       *
       * @since 1.0.43
       */
      dockedZIndex?: number;
      /**
       * Configurations for the icon that triggers the popup.
       *
       * Since v1.0.4, this behaves more like a full-fledged button rather than just an icon,
       * however the field name is kept as such for backward compatibility.
       *
       * @since 1.0.0
       */
      triggerIcon: Icon & Partial<ColoredInterface> & {
        /**
         * Whether to hide the trigger button.
         *
         * Without the provided trigger button, the only way to open the widget popup is
         * to use the openWidget function of the widget client.
         *
         * @since 1.0.0
         */
        hide: boolean;
        /**
         * Layout of icon and text contents of the trigger button.
         *
         * - ICON: icon only
         * - TEXT: text only
         * - ICON_TEXT: icon, followed by text
         * - TEXT_ICON: text, followed by icon
         *
         * @since 1.0.4
         */
        layout: 'ICON' | 'TEXT' | 'ICON_TEXT' | 'TEXT_ICON';
        /**
         * (optional) Logo sizing, for widgets whose trigger button shows `url` as a brand logo
         * (currently the shopping assistant and the ai-assistant basic entry) rather than a fixed 24x24 icon. The logo keeps its
         * natural aspect ratio: it defaults to 24px tall with its width following the image (up
         * to 240px). `height` and `width` size it in pixels. `color`/`colorDark` tint the logo
         * (as a mask); set them to `DEFAULT_ICON_COLOR` to render the image as-is.
         *
         * `padding.x` (left/right) and `padding.y` (top/bottom) override the space between the
         * button's edge and its contents, in pixels; they apply only when a logo is shown.
         *
         * The button's accessible name is always the trigger text, whatever the layout.
         *
         * Ignored by widgets that render `url` as a fixed-size icon.
         *
         * @since 1.0.38
         */
        height?: number;
        width?: number;
        padding?: {
          x?: number;
          y?: number;
        };
      };
    };
    /**
     * Buttons configuration.
     *
     * @since 1.0.0
     */
    buttons?: {
      /**
       * Primary button configuration.
       *
       * @since 1.0.0
       */
      primary: ColoredInterface;
      /**
       * Secondary button configuration.
       *
       * @since 1.0.0
       */
      secondary: ColoredInterface;
      /**
       * Plain icon-only button configuration (the chat input bar's "add image" trigger, upload
       * fallback, and idle mic button — buttons with no text label of their own).
       *
       * @since 1.0.30
       */
      icon?: ColoredInterface;
    };
    /**
     * Breadcrumb trail configuration (the past-search pill trail shown above the results pane in
     * splitlayout).
     *
     * @since 1.0.30
     */
    breadcrumbTrail?: {
      /**
       * Color of the currently-active breadcrumb pill.
       *
       * @since 1.0.30
       */
      active: ColoredInterface;
      /**
       * Color of the inactive (non-selected) breadcrumb pills. Defaults to a plain neutral color
       * when unset.
       *
       * @since 1.0.30
       */
      inactive?: ColoredInterface;
    };
    /**
     * Breakpoints configuration.
     *
     * @internal Customizable breakpoint is not currently effective as Tailwind builds code based on preset breakpoints,
     * i.e. classes such as `md:*`, `lg:*` will follow Tailwind's preset instead of the values from here.
     * Although Tailwind preset can be customized, it cannot be updated on runtime -- this configuration object
     * would need to pass in the values during runtime after the bundle has been built.
     *
     * @since 1.0.0
     */
    breakpoints: {
      /**
       * Mobile breakpoint settings.
       *
       * @since 1.0.0
       */
      mobile: ViewportWidth;
      /**
       * Tablet breakpoint settings.
       *
       * @since 1.0.0
       */
      tablet: ViewportWidth;
    };
    /**
     * Additional custom CSS to be applied to the widget.
     *
     * @since 1.0.0
     */
    customCss?: string;
    /**
     * Localization- and internationalization-related settings.
     *
     * @since 1.0.0
     */
    localization?: {
      /**
       * Default locale to be used by the widget.
       *
       * @since 1.0.0
       */
      defaultLocale: string;
      /**
       * Default currency to be used by the widget, if not present in the product metadata.
       *
       * @since 1.0.0
       */
      defaultCurrency: string;
      /**
       * Mapping of locale to displayable texts.
       *
       * @since 1.0.0
       */
      text: LanguagePack;
    };
    /**
     * Product grid- or slider-related settings.
     *
     * @since 1.0.0
     */
    productGrid?: {
      [V in ViewportType]: {
        /**
         * Number of products shown per row in grid or per slide in slider.
         *
         * @since 1.0.0
         */
        productsPerRow: number;
        /**
         * Vertical margin between each row of product cards in a grid.
         *
         * @since 1.0.0
         */
        marginVertical: number | undefined;
        /**
         * Horizontal margin between each product card in a row or slide.
         *
         * @since 1.0.0
         */
        marginHorizontal: number | undefined;
        /**
         * Chat widgets only: lays the product cards out in a single horizontally scrollable row (with a peek of the
         * neighbouring cards and prev/next arrows) instead of a wrapping grid. `productsPerRow` cards are fully
         * visible at once and `marginHorizontal` is the space between cards. Defaults to `false`.
         *
         * @since 1.0.37
         */
        horizontalScroll?: boolean;
        /**
         * Chat widgets only: number of product cards the prev/next arrows move per click when `horizontalScroll`
         * is enabled. Defaults to 2.
         *
         * @since 1.0.37
         */
        cardsPerScroll?: number;
      };
    };
    /**
     * Product card-related settings.
     *
     * @since 1.0.0
     */
    productCard?: {
      /**
       * Indicates whether clicking a product card opens the link in the same or different browser tab.
       *
       * @since 1.0.0
       */
      openLinksInNewTab: boolean;
      /**
       * The aspect ratio for the product card image; defaults to 1 / 1 (square image) if not specified.
       *
       * @since 1.0.0
       */
      imageAspectRatio?: string;
      /**
       * Optional card layout tweaks. When unset the card keeps its default stacked layout.
       *
       * @since 1.0.42
       */
      layout?: {
        /**
         * `stacked` shows the title, secondary title and price rows one under the other (default). `inline` puts the
         * title (and secondary title) on the left and the price row on the right from the tablet breakpoint up, and stacks them on phones.
         */
        details?: 'stacked' | 'inline';
        /** Render the card texts in upper case. */
        uppercase?: boolean;
      };
      /**
       * Border settings for the product card.
       *
       * @internal
       *
       * @since 1.0.12
       */
      border?: Border;
      /**
       * Configuration for price field.
       *
       * @since 1.0.0
       */
      price: HideableText & {
        /**
         * Font color for the price field.
         *
         * @since 1.0.0
         */
        fontColor: string;
        /**
         * Font color for the price field in dark mode.
         *
         * @since 1.0.0
         */
        fontColorDark: string;
        /**
         * Whether to hide the price value after the decimal point.
         *
         * @since 1.0.4
         */
        hideDecimal?: boolean;
      };
      /**
       * Configuration for original price (i.e. before discount) field.
       *
       * @since 1.0.0
       */
      originalPrice: HideableText & {
        /**
         * Font color for the original price field.
         *
         * @since 1.0.0
         */
        fontColor: string;
        /**
         * Font color for the original price field in dark mode.
         *
         * @since 1.0.0
         */
        fontColorDark: string;
        /**
         * Whether to hide the original price value after the decimal point.
         *
         * @since 1.0.4
         */
        hideDecimal?: boolean;
        /**
         * Position of the original price relative to the post-discount price.
         *
         * @since 1.0.18
         */
        position?: 'BEFORE' | 'AFTER';
        /**
         * Whether the original price, if different from the post-discount price, should be striked through.
         *
         * @since 1.0.18
         */
        strikethrough?: boolean;
      };
      /**
       * Configuration for discount display.
       *
       * @since 1.0.18
       */
      discount?: HideableText & {
        /**
         * Font color for the discount.
         *
         * @since 1.0.18
         */
        fontColor: string;
        /**
         * Font color for the discount in dark mode.
         *
         * @since 1.0.18
         */
        fontColorDark: string;
        /**
         * Configures whether the discount value is displayed as the numeric difference between
         * the original price and the discount price (<code>originalPrice - price</code>)
         * or the percentage difference (code>(originalPrice - price) / originalPrice * 100%</code>).
         *
         * @since 1.0.18
         */
        showPercentage: boolean;
        /**
         * The unit to round the discount value against. For example, if the rounding unit is 5,
         * a discount value of 17 will be rounded to 15, but if the rounding unit is 10,
         * the same value will be rounded to 20.
         *
         * Values usually used are 1, 5, and 10.
         *
         * @since 1.0.18
         */
        rounding: number;
      };
      /**
       * Configuration for primary title field.
       *
       * @since 1.0.0
       */
      title: HideableField;
      /**
       * Configuration for secondary title field.
       *
       * @since 1.0.0
       */
      secondaryTitle: HideableField;
      /**
       * Configuration for the "find similar" feature within a product card image.
       *
       * @since 1.0.0
       */
      findSimilar?: {
        /**
         * Whether the "find similar" feature is enabled or not.
         *
         * @since 1.0.0
         */
        enable: boolean;
        /**
         * Position of the "find similar" icon relative to the product card image.
         *
         * @since 1.0.0
         */
        position: ProductCardIconPosition;
        /**
         * Configurations for the find similar icon.
         *
         * @since 1.0.0
         */
        icon: IconWithBackground;
      };
      /**
       * Configuration for the "add to wishlist" feature within a product card image.
       *
       * @since 1.0.18
       */
      addToWishlist?: {
        /**
         * Whether the "add to wishlist" feature is enabled or not.
         *
         * @since 1.0.18
         */
        enable: boolean;
        /**
         * Position of the "add to wishlist" icon relative to the product card image.
         *
         * @since 1.0.18
         */
        position: ProductCardIconPosition;
        /**
         * Configurations for the add to wishlist icon, i.e. the icon when the product is not in the wishlist.
         *
         * @since 1.0.18
         */
        iconInactive?: IconWithBackground;
        /**
         * Configurations for the remove from wishlist icon, i.e. the icon when the product is in the wishlist.
         *
         * @since 1.0.18
         */
        iconActive?: IconWithBackground;
      };
      /**
       * Configuration for the "add to cart" button within a product card image.
       *
       * @since 1.0.18
       */
      addToCart?: Icon & Partial<ColoredInterface> & {
        /**
         * Whether the "add to cart" button is enabled or not.
         *
         * @since 1.0.18
         */
        enable: boolean;
        /**
         * Layout of icon and text contents of the add-to-cart button.
         *
         * - TEXT: text only
         * - ICON_TEXT: icon, followed by text
         * - TEXT_ICON: text, followed by icon
         *
         * @since 1.0.18
         */
        layout: 'TEXT' | 'ICON_TEXT' | 'TEXT_ICON';
        /**
         * Extra inputs (e.g. size, width, colour) the shopper must choose before a product can be added to cart.
         * The chosen values are passed to `callbacks.onAddToCartToggle` as its `selectedOptions` argument.
         *
         * Treated as disabled when missing or when `enable` is false.
         *
         * @since 1.0.41
         */
        options?: AddToCartOptions;
      };
      /**
       * Configuration for the image shown on product card.
       *
       * @since 1.0.10
       */
      images?: {
        /**
         * Indicates which image should be used for the main product card image.
         *
         * Possible values are:
         * - main = the main image URL of the product
         * - best_product = the best product image URL of the product
         * - best_outfit = the best outfit image URL of the product
         *
         * @since 1.0.10
         */
        mainImage: Exclude<ProductCardImageSrc, 'additional'>;
        /**
         * Indicates which image should be used when the main product card image is hovered on.
         *
         * Possible values are:
         * - best_product = the best product image URL of the product
         * - best_outfit = the best outfit image URL of the product
         * - additional = the first additional image URL of the product
         * - none = do not change the image on hover
         *
         * @since 1.0.10
         */
        hoverImage: Exclude<ProductCardImageSrc, 'main'> | 'none';
        /**
         * Whether to display alternatives as the recommendation result.
         *
         * @since 1.0.10
         */
        showAlternatives: boolean;
      };
    };
    /**
     * Configuration for the search bar.
     *
     * @internal
     *
     * @since 1.0.12
     */
    searchBar?: {
      /**
       * Configuration for the border of the search bar.
       *
       * @since 1.0.12
       */
      border?: Border;
      /**
       * Whether to show the dropdown of the search bar.
       *
       * @since 1.0.12
       */
      showDropdown?: boolean;
    };
    /**
     * Image upload-related settings. This section is relevant only for widgets that intend to support image upload.
     *
     * @since 1.0.0
     */
    imageUpload?: {
      /**
       * Whether the "image upload" feature is enabled or not.
       *
       * @since 1.0.0
       */
      enable: boolean;
      /**
       * Configurations for the "upload image" icon.
       *
       * @since 1.0.0
       */
      icon: Icon;
      /**
       * List of images which will be used as a gallery of images for quick upload.
       *
       * @since 1.0.0
       */
      images: ImageWithLabel[];
      /**
       * Number of columns in the preset image gallery grid. Defaults to 2 when unset.
       *
       * @since 1.0.30
       */
      galleryColumns?: 2 | 3;
    };
    /**
     * Popular terms settings. This is only applicable for widgets with popular terms setting available.
     *
     * @internal
     *
     * @since 1.0.6
     */
    popularTerms?: {
      /**
       * Whether the "popular term" feature is enabled or not.
       *
       * @internal
       *
       * @since 1.0.6
       */
      enable: boolean;
      /**
       * List of terms which will be used as a quick query search.
       *
       * @internal
       *
       * @since 1.0.6
       */
      terms: string[];
    };
    /**
     * Trending product settings. This is only applicable for widgets with recommended products setting available.
     *
     * @internal
     *
     * @since 1.0.6
     */
    trendingProducts?: {
      /**
       * Whether the "trending product" feature is enabled or not.
       *
       * @internal
       *
       * @since 1.0.6
       */
      enable: boolean;
      /**
       * List of trending products which will be showcased.
       *
       * @internal
       *
       * @since 1.0.6
       */
      products: TrendingProduct[];
    };
    /**
     * Configuration for a widget's chat surface (shared by shopping-assistant and any widget
     * using the common chat module): header title, layout, voice identity, the chat agent used
     * for chat calls, and the voiceEnabled/voiceGreetingEnabled/startMuted toggles controlling
     * voice behavior.
     *
     * @since 1.0.14
     */
    chatbot?: {
      /**
       * The chat agent to be used for this widget's chat calls.
       *
       * This should be set by internal ViSenze personnel as the value needs to correspond
       * to an internally recognized chat agent. Defaults to the widget's built-in agent when
       * unset.
       *
       * @internal
       *
       * @since 1.0.14
       */
      chatAgent?: string;
      /**
       * (optional) Product metadata fields the chat agent's LLM may read when answering, sent
       * as the comma-separated `attrs_to_use` parameter of the shopping-assistant API (e.g.
       * `['description', 'tags']`). Values are catalog field names. Unlike
       * `searchSettings.attrs_to_get`, which only controls the fields returned to the widget for
       * display, this controls what the bot can see and reason about.
       *
       * When unset or empty, the parameter is not sent and the backend's default fields are used
       * (title, price, gender, category, brand, sizes and colors). Supported by every widget using
       * the common chat module (shopping-assistant, embedded-shopping-assistant,
       * ai-search-launcher).
       *
       * @since 1.0.38
       */
      attrsToUse?: string[];
      /**
       * (optional) Structured welcome screen shown at the top of an empty conversation, in place
       * of the plain chat-bubble greeting: a main message (`title`), an introduction (`intro`)
       * and a labelled list of starter suggestion chips. Supported by every widget using the
       * common chat window (ai-search-launcher, shopping-assistant).
       *
       * The block is not part of the chat history. It disappears once the user sends their first
       * message (typed, or by clicking a chip — a chip is sent as a normal message) and is not
       * shown again when an existing conversation is resumed. While `enabled` is true it replaces
       * the widget's own opening greeting (`launcher.greetings.ai` for ai-search-launcher, the
       * `openingMessage1`/`openingMessage2` texts for shopping-assistant); use `spokenGreeting` to still
       * narrate a custom welcome.
       *
       * @since 1.0.37
       */
      welcomeScreen?: {
        /**
         * Turns the structured welcome on. Defaults to `false`, keeping the widget's existing
         * greeting.
         *
         * @since 1.0.37
         */
        enabled?: boolean;
        /**
         * Main welcome message, rendered as the heading (e.g. `Hi, I'm Fitzy 👋`). Emoji can be
         * included directly in the text.
         *
         * @since 1.0.37
         */
        title?: string;
        /**
         * Introduction paragraph rendered under the title.
         *
         * @since 1.0.37
         */
        intro?: string;
        /**
         * Small label rendered above the suggestion chips (e.g. `Not sure where to start? Ask
         * Fitzy`). Hidden when `suggestions` is empty.
         *
         * @since 1.0.37
         */
        suggestionsLabel?: string;
        /**
         * Starter suggestion chips. Clicking one sends its text as the user's message. Arrays
         * replace (not merge) when overridden.
         *
         * @since 1.0.37
         */
        suggestions?: string[];
        /**
         * Optional spoken welcome greeting. Narration only — it is never shown as a chat bubble or
         * added to chat history. Spoken when the chat opens (or a new chat starts) with the welcome
         * block visible, if `voiceGreetingEnabled` is on and voice isn't muted. Not spoken when
         * resuming an existing conversation. Leave unset or empty for no narration.
         *
         * @since 1.0.37
         */
        spokenGreeting?: string;
        /**
         * Set to `false` to silence `spokenGreeting` without removing its text. Defaults to `true`.
         *
         * @since 1.0.37
         */
        spokenGreetingEnabled?: boolean;
      };
      /**
       * (optional) Master toggle for voice capability throughout this widget's chat surface:
       * recording, spoken replies/greetings, the in-chat microphone button, and the mute/unmute
       * toggle. When unset (or false), all voice UI is hidden and no voice requests are made.
       *
       * @since 1.0.29
       */
      voiceEnabled?: boolean;
      /**
       * (optional) Voice ID used for spoken replies and greetings. Default to the widget's
       * built-in voice when unset. Only takes effect when `voiceEnabled` is set.
       *
       * @since 1.0.29
       */
      voiceId?: string;
      /**
       * (optional) Voice-provider model ID used for spoken replies and greetings. Defaults to
       * the widget's built-in model when unset.
       *
       * @since 1.0.29
       */
      voiceModelId?: string;
      /**
       * (optional) Voice settings forwarded to the synthesis proxy. Defaults to the widget's
       * built-in settings when unset.
       *
       * @since 1.0.29
       */
      voiceSettings?: VoiceSettings;
      /**
       * Title shown in the full-screen chat header.
       *
       * @since 1.0.30
       */
      title?: string;
      /**
       * Icon shown beside each chat answer (the assistant's avatar). Set `url` to a brand logo to
       * replace the default sparkle icon; `color`/`colorDark` tint the logo (as a mask), or leave
       * them unset to render the image as-is. Falls back to the default sparkle icon when `url`
       * is unset.
       *
       * @since 1.0.36
       */
      botIcon?: Partial<Icon>;
      /**
       * Master toggle for greeting audio. When unset or false, greetings are
       * shown as text only (if at all) and never spoken.
       *
       * @since 1.0.30
       */
      voiceGreetingEnabled?: boolean;
      /**
       * Whether a session starts muted (voice output suppressed) by default.
       * Mute state itself is session-only and not persisted.
       *
       * @since 1.0.30
       */
      startMuted?: boolean;
      /**
       * Which layout the full-screen chat surface renders. `'chatlayout'`
       * (default) is the existing single-column chat UI, unchanged, at every
       * breakpoint. `'splitlayout'` renders a two-pane split (chat left,
       * products right) on tablet/desktop once the conversation has actual
       * results; below the mobile breakpoint, or before any results exist, it
       * renders identically to `'chatlayout'`.
       *
       * @since 1.0.30
       */
      layout?: 'chatlayout' | 'splitlayout';
      /**
       * Configuration for the input bar (the text input plus its image/camera/mic/send controls,
       * docked at the bottom of the chat surface).
       *
       * @since 1.0.30
       */
      inputBar?: {
        /**
         * Top border separating the input bar from the message list above it. Defaults to a plain
         * neutral border when unset.
         *
         * @since 1.0.30
         */
        border?: Border;
        /**
         * Background/text color of the camera+upload popover opened by the "add image" trigger.
         *
         * @since 1.0.30
         */
        menuPanel?: ColoredInterface & {
          /**
           * Border around the popover panel.
           *
           * @since 1.0.30
           */
          border?: Border;
        };
        /**
         * Color of the mic button's icon while actively recording (replaces the idle mic icon
         * with a stop icon in this color). Defaults to red when unset.
         *
         * @since 1.0.30
         */
        voiceRecordingColor?: string;
        /**
         * Color of the recording-state icon in dark mode.
         *
         * @since 1.0.30
         */
        voiceRecordingColorDark?: string;
      };
      /**
       * Configuration specific to the two-pane split layout (`layout: 'splitlayout'`): the
       * fixed-width chat pane on the left and the divider separating it from the products pane.
       *
       * @since 1.0.30
       */
      splitLayout?: {
        /** Width of the chat pane, in px. Defaults to 400 when unset. @since 1.0.30 */
        paneWidth?: number;
        /** Divider border between the chat pane and the products pane. @since 1.0.30 */
        divider?: Border;
      };
      /**
       * Resumes a returning visitor's conversation instead of always starting fresh. Only the
       * chat id (plus a sliding TTL, see `persistChatTtlMinutes`) is kept in `localStorage`;
       * messages are always re-fetched from the backend's chat-history endpoint on mount.
       * Defaults to disabled — opt in per deployment. Supported by shopping-assistant,
       * ai-search-launcher, and embedded-shopping-assistant; embedded-shopping-assistant
       * additionally scopes the stored session to its `query` prop, so a conversation only
       * resumes while the visitor stays on the same product.
       *
       * @since 1.0.34
       */
      persistChatEnabled?: boolean;
      /**
       * Minutes a conversation stays resumable after the last activity (open/send/close) before
       * `persistChatEnabled` starts a fresh one instead. Defaults to 30.
       *
       * @since 1.0.34
       */
      persistChatTtlMinutes?: number;
      /**
       * How markdown links written by the assistant (e.g. `[Track order](https://…)`) are shown
       * in chat messages. Allowed links become clickable; any other link stays as plain text.
       * Supported by every widget using the common chat window (shopping-assistant,
       * embedded-shopping-assistant, ai-search-launcher, ai_assistant).
       *
       * @since 1.0.42
       */
      links?: {
        /**
         * Set to `false` to show links as plain text. Defaults to `true`.
         *
         * @since 1.0.42
         */
        enabled?: boolean;
        /**
         * Whether a clicked link opens in a new tab. Defaults to `true`.
         *
         * @since 1.0.42
         */
        openInNewTab?: boolean;
        /**
         * URL schemes allowed to become clickable, e.g. `['https', 'tel']`. Arrays replace (not
         * merge) when overridden. Defaults to `['http', 'https', 'mailto']`. `javascript`, `data`
         * and `vbscript` links are never made clickable, even if listed.
         *
         * @since 1.0.42
         */
        allowedProtocols?: string[];
        /**
         * Whether site-relative links (starting with `/`, e.g. `/cart`) are clickable. Defaults
         * to `true`.
         *
         * @since 1.0.42
         */
        allowRelative?: boolean;
        /**
         * Whether links are underlined. Defaults to `true`.
         *
         * @since 1.0.42
         */
        underline?: boolean;
        /**
         * Link text color. Defaults to the message text color when unset.
         *
         * @since 1.0.42
         */
        fontColor?: string;
        /**
         * Link text color in dark mode. Defaults to the message text color when unset.
         *
         * @since 1.0.42
         */
        fontColorDark?: string;
      };
      /**
       * Message shown in the chat when a reply fails, so the shopper isn't left looking at a chat
       * that seems frozen. Three cases, each with its own text (set through
       * `localization.text`): `chatTemporaryError` when the server reports an error,
       * `chatInvalidMessageError` when the server rejects the message (HTTP 400), and
       * `chatNetworkError` when the connection fails. Supported by every widget using the common
       * chat module (shopping-assistant, embedded-shopping-assistant, ai-search-launcher,
       * ai_assistant).
       *
       * @since 1.0.42
       */
      errorMessage?: Partial<ColoredInterface> & {
        /**
         * Set to `false` to show nothing when a reply fails. Defaults to `true`.
         *
         * @since 1.0.42
         */
        enabled?: boolean;
        /**
         * Set to `false` to show nothing when the connection fails (the server-reported and
         * rejected-message cases still show). Defaults to `true`.
         *
         * @since 1.0.42
         */
        showOnNetworkError?: boolean;
        /**
         * Border around the error message bubble. Defaults to the normal message bubble border.
         *
         * @since 1.0.42
         */
        border?: Border;
      };
      /**
       * The "reference product" card drawn above a user message that was sent with product details, i.e.
       * `sendChatMessage(message, { pid, product: { title, imageUrl } })`. Messages sent without `product`
       * never show a card, so this only matters to pages that pass it. Supported by every widget using the
       * common chat module (shopping-assistant, embedded-shopping-assistant, ai-search-launcher, ai_assistant).
       *
       * @since 1.0.44
       */
      productReference?: Partial<ColoredInterface> & {
        /**
         * Set to `false` to never draw the card (the message is still sent with its pid). Defaults to `true`.
         */
        show?: boolean;
        /**
         * Label before the product title. Defaults to the `productReferenceLabel` text ("About:"), which
         * can also be changed through `localization.text`. A per-message `product.label` wins over both.
         */
        label?: string;
        /**
         * Border around the card. Defaults to none.
         */
        border?: Border;
      };
    };
    /**
     * (optional) Settings specific to the ai_assistant widget. The fields directly under
     * `aiAssistant` configure the chat drawer that every entry point shares; `promptBox` configures
     * the `prompt-box` entry point: the compact inline "Ask AI" panel with suggested questions that
     * opens the chat drawer when the shopper sends a message.
     *
     * @since 1.0.41
     */
    aiAssistant?: {
      /**
       * Side of the screen the chat drawer slides in from when the shopper asks something (the same side-mounted panel the shopping-assistant widget uses). Defaults to `right`
       * (set in the widget's default config); `popup.position` is used only if this is explicitly unset. On tablet and mobile the drawer fills the screen regardless of this setting.
       *
       * @since 1.0.41
       */
      chatPosition?: 'left' | 'right';
      /**
       * (optional) Title of the chat: the header of both the side drawer (opened by the basic and
       * prompt-box entries) and the full-screen chat (opened by the launcher entry). When unset or
       * blank, falls back to `chatbot.title`, then the widget's default `widgetTitle` text
       * ("Shopping Assistant" in English).
       *
       * @since 1.0.41
       */
      chatTitle?: string;
      /**
       * (optional) A logo shown next to the chat title in the header of both the side drawer and the
       * full-screen chat.
       *
       * `layout` picks what the header shows: `ICON_TEXT` (default) the logo then the title text,
       * `ICON` only the logo, `TEXT` only the title text, `TEXT_ICON` the text then the logo. The title text
       * stays available to screen readers whatever the layout. `height` and `width` size the logo in pixels;
       * the image is fitted inside without stretching and the height defaults to 24. `color`/`colorDark`
       * tint the logo as a mask; leave them unset (or `DEFAULT_ICON_COLOR`) to show the image as-is, which
       * is what a full-color logo or a GIF needs. Without a `url` only the title text is shown.
       *
       * @since 1.0.41
       */
      chatTitleIcon?: Partial<Icon> & {
        layout?: 'ICON' | 'TEXT' | 'ICON_TEXT' | 'TEXT_ICON';
        height?: number;
        width?: number;
      };
      /**
       * (optional) Font size of the chat title, in pixels, in both the side drawer and the full-screen
       * chat. When unset the containers keep their own title size.
       *
       * @since 1.0.41
       */
      chatTitleFontSize?: number;
      /**
       * (optional) Settings of the `prompt-box` entry point.
       *
       * @since 1.0.41
       */
      promptBox?: {
        /**
         * (optional) Title text shown in the panel's title row (e.g. "Ask Fitzy"). When unset or blank,
         * the localized `promptBoxTitle` text is used instead; but if a `titleIcon` logo is configured
         * and no title is set, the title row shows just the logo (the text stays available to screen
         * readers). Set a title to show it next to the logo.
         *
         * @since 1.0.41
         */
        title?: string;
        /**
         * (optional) A short line of text shown under the title row and above the suggestion chips,
         * e.g. "Need a hand?".
         * Omit or leave blank to show nothing.
         *
         * @since 1.0.41
         */
        message?: string;
        /**
         * (optional) Colors of the send button (inside the text input) and the Find Similar button,
         * which always share the same colors. Any color left unset falls back to the widget's accent:
         * `generalLayout.fontColor` for the background and `generalLayout.backgroundColor` for the
         * text and arrow (and their dark-mode counterparts).
         *
         * @since 1.0.41
         */
        buttonColors?: {
          backgroundColor?: string;
          backgroundColorDark?: string;
          fontColor?: string;
          fontColorDark?: string;
        };
        /**
         * (optional) Icon shown at the start of the text input, inside it. `url` is required for it to
         * appear; `height` and `width` size it in pixels (the image is fitted without stretching, height
         * defaults to 20); `color`/`colorDark` tint it as a mask. Omit to show no icon.
         *
         * @since 1.0.41
         */
        inputIcon?: Partial<Icon> & {
          height?: number;
          width?: number;
        };
        /**
         * Questions shown as tappable chips above the input while the panel is collapsed. The chips
         * sit side by side and wrap onto the next row when the panel is too narrow.
         * Tapping one sends it. The chips disappear once the conversation starts. Omit or leave
         * empty to show no chips.
         *
         * @since 1.0.41
         */
        suggestedQuestions?: string[];
        /**
         * Maximum number of suggested-question chips shown, taken from the start of
         * `suggestedQuestions`. Lower this to save vertical space when the chips wrap onto several rows. Defaults to 5.
         *
         * @since 1.0.41
         */
        maxSuggestedQuestions?: number;
        /**
         * "Find Similar" button shown beside the text input. Clicking it sends a fixed message to
         * the assistant (as if the shopper had typed it), so the assistant looks for products
         * similar to the one the widget is placed on.
         *
         * @since 1.0.41
         */
        findSimilar?: {
          /**
           * Shows the button. Defaults to `false`.
           *
           * @since 1.0.41
           */
          enabled?: boolean;
          /**
           * Button label. When unset or blank, the localized `promptBoxFindSimilar` text is used.
           *
           * @since 1.0.41
           */
          label?: string;
          /**
           * Message sent to the assistant when the button is clicked. Defaults to
           * `find similar products`.
           *
           * @since 1.0.41
           */
          message?: string;
        };
        /**
         * Brand logo shown in the panel's title row, in place of the default sparkle icon.
         *
         * `layout` picks what the title row shows: `ICON_TEXT` (default when a `title` is set) shows the
         * logo then the title text, `ICON` (default when no `title` is set) only the logo, `TEXT` only the title text, `TEXT_ICON` the text then the
         * logo. The title text stays available to screen readers whatever the layout.
         * `height` and `width` size the logo in pixels; the image is fitted inside without
         * stretching, and the height defaults to 24. `color`/`colorDark` tint the logo as a mask.
         * Without a `url`, the default sparkle icon and the title text are shown.
         *
         * @since 1.0.41
         */
        titleIcon?: Partial<Icon> & {
          layout?: 'ICON' | 'TEXT' | 'ICON_TEXT' | 'TEXT_ICON';
          height?: number;
          width?: number;
        };
      };
      /**
       * (optional) Settings of the `launcher` entry point: its three entry-bar buttons (image, mic,
       * Ask AI), the mic entry point's recording duration and per-entry-point greeting text. The
       * launcher entry opens the shared conversation in a full-screen chat.
       *
       * @since 1.0.41
       */
      launcher?: {
        /**
         * Maximum duration, in seconds, that the mic entry point's full-screen
         * recording state stays open before it is automatically stopped (as if
         * the user had clicked to stop). Defaults to 5.
         *
         * @since 1.0.41
         */
        voiceRecordingMaxDurationSeconds?: number;
        /**
         * Per-entry-point greeting text, spoken (if `chat.voiceGreetingEnabled`)
         * and/or shown when that entry point is opened. `image`/`mic` and `ai`
         * behave differently: see each field's own doc comment.
         *
         * @since 1.0.41
         */
        greetings?: {
          /**
           * Shown as the image entry point's own prompt caption and spoken via voice narration (if
           * `chat.voiceGreetingEnabled`) every time it opens — including every time an existing
           * conversation is resumed into it, not just the first. Unlike `ai`'s greeting, this is
           * label/narration copy only: it never becomes part of the conversation's chat history, so
           * opening this entry point and never submitting a photo leaves no trace of a conversation
           * ever having started.
           *
           * @since 1.0.41
           */
          image?: string;
          /** Same behavior as `image`, but for the microphone entry point. @since 1.0.41 */
          mic?: string;
          /**
           * Shown and spoken as the conversation's actual opening message the first time a new "Ask
           * AI" conversation starts — added to real, persisted chat history (via `chat.playGreeting`),
           * unlike `image`/`mic`'s greetings. Not replayed when resuming an existing conversation.
           *
           * @since 1.0.41
           */
          ai?: string;
        };
        /**
         * (optional) Whether the search bar's image-search button is shown.
         * Defaults to `true` (enabled) when unset — set to `false` to remove
         * this entry point entirely.
         *
         * @since 1.0.41
         */
        cameraEntryEnabled?: boolean;
        /**
         * (optional) Whether the search bar's mic-search button is shown.
         * Defaults to `true` (enabled) when unset — set to `false` to remove
         * this entry point entirely. Independent of `chat.voiceEnabled`.
         *
         * @since 1.0.41
         */
        micEntryEnabled?: boolean;
        /**
         * (optional) Whether the search bar's "Ask AI" button is shown.
         * Defaults to `true` (enabled) when unset — set to `false` to remove
         * this entry point entirely.
         *
         * @since 1.0.41
         */
        askAiEntryEnabled?: boolean;
        /**
         * (optional) Brand logo for the search bar's "Ask AI" button. Set `url` to show the logo
         * (at its natural aspect ratio) in place of — or alongside — the button's `triggerAskAi`
         * text; `color`/`colorDark` tint the logo (as a mask), or leave them unset to render the image
         * as-is. Without `url`, the button shows its text only.
         *
         * `layout` arranges logo and text, the same way `popup.triggerIcon.layout` does, and defaults
         * to `ICON` (logo only) when `url` is set:
         * - ICON: logo only
         * - TEXT: text only
         * - ICON_TEXT: logo, followed by text
         * - TEXT_ICON: text, followed by logo
         *
         * `height` and `width` size the logo in pixels; the image is fitted inside without stretching.
         * With `ICON` the button keeps the camera button's border and 38px height, with a 32px-tall
         * logo and an even 2px inset on all sides. Beside text the logo defaults to 22px tall, with
         * its width following the image's aspect ratio (up to 240px), and the button keeps its normal
         * padding. `padding.x` (left/right) and `padding.y` (top/bottom) override that default space
         * between the button's border and its contents, in pixels; they apply only when a logo is
         * shown, so a text-only button always matches the camera/mic buttons.
         *
         * The button's accessible name is always the `a11yOpenAskAi` text, whatever the layout.
         *
         * @since 1.0.41
         */
        askAiEntryIcon?: Partial<Icon> & {
          layout?: 'ICON' | 'TEXT' | 'ICON_TEXT' | 'TEXT_ICON';
          height?: number;
          width?: number;
          padding?: {
            x?: number;
            y?: number;
          };
        };
        /**
         * (optional) Whether the full-screen chat footer's inline "open camera" button is
         * shown once a conversation is active. Defaults to `true` (enabled) when
         * unset. Image upload (drag/drop or file picker) is unaffected by this
         * flag.
         *
         * @since 1.0.41
         */
        chatCameraEnabled?: boolean;
        /**
         * (optional) How the launcher entry opens the conversation: `'fullscreen'` (default)
         * opens the full-screen chat; `'drawer'` opens the side drawer shared with the basic
         * and prompt-box entries. In drawer mode the camera and mic buttons open the drawer
         * directly (the image / mic entry screens exist only in the full-screen chat).
         */
        chatMode?: 'fullscreen' | 'drawer';
      };
    };
    /**
     * Configuration specific to the AI Search Launcher widget's entry points:
     * which of the three (image, mic, Ask AI) are enabled, the mic entry
     * point's recording duration, and per-entry-point greeting text.
     *
     * @since 1.0.30
     */
    launcher?: {
      /**
       * Maximum duration, in seconds, that the mic entry point's full-screen
       * recording state stays open before it is automatically stopped (as if
       * the user had clicked to stop). Defaults to 5.
       *
       * @since 1.0.30
       */
      voiceRecordingMaxDurationSeconds?: number;
      /**
       * Per-entry-point greeting text, spoken (if `chat.voiceGreetingEnabled`)
       * and/or shown when that entry point is opened. `image`/`mic` and `ai`
       * behave differently: see each field's own doc comment.
       *
       * @since 1.0.30
       */
      greetings?: {
        /**
         * Shown as the image entry point's own prompt caption and spoken via voice narration (if
         * `chat.voiceGreetingEnabled`) every time it opens — including every time an existing
         * conversation is resumed into it, not just the first. Unlike `ai`'s greeting, this is
         * label/narration copy only: it never becomes part of the conversation's chat history, so
         * opening this entry point and never submitting a photo leaves no trace of a conversation
         * ever having started.
         *
         * @since 1.0.30
         */
        image?: string;
        /** Same behavior as `image`, but for the microphone entry point. @since 1.0.30 */
        mic?: string;
        /**
         * Shown and spoken as the conversation's actual opening message the first time a new "Ask
         * AI" conversation starts — added to real, persisted chat history (via `chat.playGreeting`),
         * unlike `image`/`mic`'s greetings. Not replayed when resuming an existing conversation.
         *
         * @since 1.0.30
         */
        ai?: string;
      };
      /**
       * (optional) Whether the top entry-bar's image-search button is shown.
       * Defaults to `true` (enabled) when unset — set to `false` to remove
       * this entry point entirely.
       *
       * @since 1.0.30
       */
      cameraEntryEnabled?: boolean;
      /**
       * (optional) Whether the top entry-bar's mic-search button is shown.
       * Defaults to `true` (enabled) when unset — set to `false` to remove
       * this entry point entirely. Independent of `chat.voiceEnabled`.
       *
       * @since 1.0.30
       */
      micEntryEnabled?: boolean;
      /**
       * (optional) Whether the top entry-bar's "Ask AI" button is shown.
       * Defaults to `true` (enabled) when unset — set to `false` to remove
       * this entry point entirely.
       *
       * @since 1.0.30
       */
      askAiEntryEnabled?: boolean;
      /**
       * (optional) Brand logo for the top entry-bar's "Ask AI" button. Set `url` to show the logo
       * (at its natural aspect ratio) in place of — or alongside — the button's `triggerAskAi`
       * text; `color`/`colorDark` tint the logo (as a mask), or leave them unset to render the image
       * as-is. Without `url`, the button shows its text only, as before.
       *
       * `layout` arranges logo and text, the same way `popup.triggerIcon.layout` does, and defaults
       * to `ICON` (logo only) when `url` is set:
       * - ICON: logo only
       * - TEXT: text only
       * - ICON_TEXT: logo, followed by text
       * - TEXT_ICON: text, followed by logo
       *
       * `height` and `width` size the logo in pixels; the image is fitted inside without stretching.
       * With `ICON` the button keeps the camera button's border and 38px height, with a 32px-tall
       * logo and an even 2px inset on all sides. Beside text the logo defaults to 22px tall, with
       * its width following the image's aspect ratio (up to 240px), and the button keeps its normal
       * padding. `padding.x` (left/right) and `padding.y` (top/bottom) override that default space
       * between the button's border and its contents, in pixels; they apply only when a logo is
       * shown, so a text-only button always matches the camera/mic buttons.
       *
       * The button's accessible name is always the `a11yOpenAskAi` text, whatever the layout.
       *
       * @since 1.0.37
       */
      askAiEntryIcon?: Partial<Icon> & {
        layout?: 'ICON' | 'TEXT' | 'ICON_TEXT' | 'TEXT_ICON';
        height?: number;
        width?: number;
        padding?: {
          x?: number;
          y?: number;
        };
      };
      /**
       * (optional) Whether the in-chat footer's inline "open camera" button is
       * shown once a conversation is active. Defaults to `true` (enabled) when
       * unset. Image upload (drag/drop or file picker) is unaffected by this
       * flag.
       *
       * @since 1.0.30
       */
      chatCameraEnabled?: boolean;
    };
  };
  /**
   * Additional settings to be applied to the widget that are set from external platforms,
   * such as e-commerce connectors.
   *
   * @internal
   *
   * @since 1.0.0
   */
  platformSettings?: {
    /**
     * The name of the platform.
     *
     * @since 1.0.0
     */
    platformName: string;
    /**
     * Custom CSS set by the platform.
     *
     * @since 1.0.0
     */
    customCss: string;
  };
  /**
   * Set to true to disable sending of events to ViSenze Analytics.
   *
   * Note that setting this to true does NOT disable the trackingCallback event.
   *
   * @internal
   *
   * @since 1.0.0
   */
  disableAnalytics: boolean;
  /**
   * Indicates whether this placement is using preset code or custom code.
   *
   * @internal
   *
   * @since 1.0.2
   */
  isCustomScript?: boolean | string;
}

/**
 * Represents a viewport width.
 *
 * This interface is actually a very small subset of MediaQueryFeatures from react-responsive,
 * used to determine a viewport based on width only.
 */
interface ViewportWidth {
  /**
   * Minimum width of the viewport. Not currently used.
   *
   * @since 1.0.0
   */
  minWidth?: number;
  /**
   * Maximum width of the viewport.
   *
   * @since 1.0.0
   */
  maxWidth?: number;
}

export type RecursivePartial<T> = T extends never[] ? T : { [P in keyof T]?: RecursivePartial<T[P]> };
