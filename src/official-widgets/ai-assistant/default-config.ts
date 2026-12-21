import { DEFAULT_CUSTOMIZATIONS as AI_SEARCH_LAUNCHER_CUSTOMIZATIONS } from '../ai-search-launcher/default-config';
import { DEFAULT_CUSTOMIZATIONS as ESA_DEFAULT_CUSTOMIZATIONS } from '../embedded-shopping-assistant/default-config';
import {
  DEFAULT_CUSTOMIZATIONS as SHOPPING_ASSISTANT_CUSTOMIZATIONS,
  DEFAULT_TEXTS as SHOPPING_ASSISTANT_TEXTS,
} from '../shopping-assistant/default-config';
import type { LanguagePack } from '../../common/locales/locale';
import type { WidgetConfig } from '../../common/wigmix-core';

// Merges language packs locale by locale; a later pack's keys win.
const mergeLanguagePacks = (...packs: LanguagePack[]): LanguagePack => packs.reduce<LanguagePack>((merged, pack) => {
  Object.entries(pack).forEach(([locale, texts]) => {
    merged[locale] = { ...merged[locale], ...texts };
  });
  return merged;
}, {});

// Texts of the prompt-box entry and the chat drawer.
const PROMPT_BOX_TEXTS: LanguagePack = {
  en: {
    promptBoxTitle: 'Ask AI about this product',
    promptBoxPlaceholder: 'Ask a question',
    a11yCloseChat: 'Close chat',
    promptBoxFindSimilar: 'Find Similar',
    gettingOverview: 'Thinking...',
    findingProducts: 'Finding products...',
    price: '{price}',
    originalPrice: '{originalPrice}',
    discount: '{discount} off',
    addToCart: 'Add to Cart',
    a11yProductResultsShown: '{count} products found',
    a11yAssistantThinking: 'Assistant is thinking',
    a11yChatMessages: 'Shopping assistant messages',
    a11yScrollToLatestMessage: 'Scroll to latest message',
    a11ySuggestedReplies: 'Suggested replies',
    a11yUploadedImage: 'Uploaded image',
    nowDescribing: 'Now Describing',
    showMore: 'Show more...',
    a11yCloseFullScreen: 'Close full screen',
    a11yEnableMute: 'Unmute voice output',
    a11yToggleMute: 'Mute voice output',
    a11yStartNewChat: 'Start new chat',
    a11yAddImage: 'Add image',
    a11yUploadImage: 'Upload an image to search',
    a11yOpenCamera: 'Open camera',
    a11yCameraDrawer: 'Camera',
    a11yCameraPreview: 'Camera preview — point at the item to search',
    a11yCloseCamera: 'Close camera',
    a11yTakePhoto: 'Take photo',
    a11ySwitchCamera: 'Switch camera',
    a11yCameraError: 'Camera unavailable — check permissions or try switching cameras',
    a11yStopVoiceInput: 'Stop recording and send',
    holdMicToRecord: 'Hold the mic to record',
    voiceInputError: 'Voice input unavailable',
    voiceOutputError: 'Voice narration is temporarily unavailable',
    a11yChatInput: 'Type your question',
    chatBoxPlaceholder: 'Type your message',
    a11yTranscribingVoice: 'Transcribing voice message',
    a11yListening: 'Listening',
    a11yHoldMicInstructions: 'Press and hold, or press and hold Space or Enter, to record. Release to send.',
    a11ySendMessage: 'Send message',
    a11yScrollProductsPrev: 'Previous products',
    a11yScrollProductsNext: 'Next products',
    productReferenceLabel: 'About:',
  },
};

// Texts of the launcher entry (its entry-bar buttons) and of the full-screen chat it opens: welcome
// screens, split layout, breadcrumb trail. Same copy as ai-search-launcher; only keys the other packs
// don't define (shared keys keep this widget's own copy).
const LAUNCHER_TEXTS: LanguagePack = {
  en: {
    triggerAskAi: 'AI Mode',
    a11yOpenImageSearch: 'Search by image',
    a11yOpenVoiceSearch: 'Search by voice',
    a11yOpenAskAi: 'AI Mode',
    imageEntryPrompt: 'Take a photo or upload an image and I\'ll find similar products.',
    dragImageToSearch: 'Drag an image or click to browse',
    tapToSearchImage: 'tap here to search an image',
    browsePhotos: 'Browse photos',
    useCamera: 'Use camera',
    tapProductGallery: 'Or tap a trending look',
    a11yGalleryImageOption: 'Trending look {index}',
    imageSearchLabel: 'Image search',
    hintResultsShown: '↳ {count} results shown',
    a11yLoadingResults: 'Loading results',
    a11yBreadcrumbTrail: 'Search refinement steps',
    a11ySelectResultSet: 'Show results for: {label}',
    a11yShowMoreBreadcrumbs: 'Show {count} more searches',
    a11yHiddenBreadcrumbs: 'Hidden searches',
    a11yVoicePending: 'Preparing to listen',
    a11yTapToRecord: 'Tap to record',
  },
};

// The basic entry's texts (triggerCTA, widgetTitle, ...) come from shopping-assistant; the prompt box's and
// the chat drawer's from PROMPT_BOX_TEXTS, which wins where both define a key. LAUNCHER_TEXTS only adds
// keys neither defines, so its order does not matter.
// getLocaleTexts picks a whole locale pack (no per-key fallback), so every locale gets the English text of
// any key it lacks (this widget's own texts are English only) instead of showing raw ids. Returns new packs;
// a locale's own keys are never overwritten.
export const withEnglishFallback = (packs: LanguagePack): LanguagePack => {
  const english = packs['en'];
  if (!english) {
    return packs;
  }
  return Object.fromEntries(Object.entries(packs).map(([locale, texts]) => [locale, { ...english, ...texts }]));
};

export const WIDGET_TEXTS: LanguagePack = mergeLanguagePacks(SHOPPING_ASSISTANT_TEXTS, LAUNCHER_TEXTS, PROMPT_BOX_TEXTS);

// Adds another widget's texts to `widgetTexts`, never replacing an id a locale already defines. For an id the
// widget defines in English only, the other widget's translation is taken only when both widgets' English
// texts are the same (the same source string); otherwise the locale keeps the widget's English fallback.
// Returns new packs; neither input is mutated.
export const addTextsFrom = (widgetTexts: LanguagePack, otherTexts: LanguagePack): LanguagePack => {
  const widgetEnglish = widgetTexts['en'] ?? {};
  const otherEnglish = otherTexts['en'] ?? {};
  const additions = Object.fromEntries(Object.entries(otherTexts).map(([locale, texts]) => [
    locale,
    Object.fromEntries(Object.entries(texts).filter(([id]) => !(id in (widgetTexts[locale] ?? {}))
      && (!(id in widgetEnglish) || widgetEnglish[id] === otherEnglish[id]))),
  ]));
  return mergeLanguagePacks(widgetTexts, additions);
};

// The embedded entry's texts, i.e. what addTextsFrom(WIDGET_TEXTS, <embedded-shopping-assistant's DEFAULT_TEXTS>) adds:
// the ids this widget lacks (seeResults, noQueryProvided, aiOverviewLabel) and the translations of the English-only ids
// both widgets word the same (a11yCloseFullScreen, a11yEnableMute, a11yToggleMute, gettingOverview, findingProducts),
// which the other entries then show too.
// Copied here instead of importing embedded-shopping-assistant's DEFAULT_TEXTS, which would bundle all of its texts in
// 11 languages (~2.6 KB gzip) only for these. default-config.spec.ts checks that the result is still exactly what
// addTextsFrom gives with that widget's full texts, and fails (naming the text) when either widget's texts change.
const EMBEDDED_ENTRY_TEXTS: LanguagePack = {
  en: {
    seeResults: 'See Results',
    noQueryProvided: 'No search query provided.',
    aiOverviewLabel: 'AI Overview',
  },
  es: {
    seeResults: 'Ver resultados',
    noQueryProvided: 'No se proporcionó ninguna consulta de búsqueda.',
    gettingOverview: 'Pensando...',
    findingProducts: 'Buscando productos...',
    aiOverviewLabel: 'Resumen de IA',
    a11yCloseFullScreen: 'Cerrar pantalla completa',
    a11yEnableMute: 'Activar salida de voz',
    a11yToggleMute: 'Silenciar salida de voz',
  },
  fr: {
    seeResults: 'Voir les résultats',
    noQueryProvided: 'Aucune requête de recherche fournie.',
    gettingOverview: 'Réflexion en cours...',
    findingProducts: 'Recherche de produits...',
    aiOverviewLabel: 'Aperçu IA',
    a11yCloseFullScreen: 'Fermer le plein écran',
    a11yEnableMute: 'Réactiver la sortie vocale',
    a11yToggleMute: 'Couper la sortie vocale',
  },
  pt: {
    seeResults: 'Ver resultados',
    noQueryProvided: 'Nenhuma consulta de pesquisa fornecida.',
    gettingOverview: 'Pensando...',
    findingProducts: 'Encontrando produtos...',
    aiOverviewLabel: 'Visão geral de IA',
    a11yCloseFullScreen: 'Fechar tela cheia',
    a11yEnableMute: 'Ativar saída de voz',
    a11yToggleMute: 'Silenciar saída de voz',
  },
  de: {
    seeResults: 'Ergebnisse anzeigen',
    noQueryProvided: 'Keine Suchanfrage angegeben.',
    gettingOverview: 'Denke nach...',
    findingProducts: 'Produkte werden gesucht...',
    aiOverviewLabel: 'KI-Übersicht',
    a11yCloseFullScreen: 'Vollbild schließen',
    a11yEnableMute: 'Sprachausgabe aktivieren',
    a11yToggleMute: 'Sprachausgabe stummschalten',
  },
  it: {
    seeResults: 'Vedi risultati',
    noQueryProvided: 'Nessuna query di ricerca fornita.',
    gettingOverview: 'Sto pensando...',
    findingProducts: 'Ricerca dei prodotti...',
    aiOverviewLabel: 'Panoramica IA',
    a11yCloseFullScreen: 'Chiudi schermo intero',
    a11yEnableMute: 'Riattiva l\'uscita vocale',
    a11yToggleMute: 'Disattiva l\'uscita vocale',
  },
  pl: {
    seeResults: 'Zobacz wyniki',
    noQueryProvided: 'Nie podano zapytania wyszukiwania.',
    gettingOverview: 'Myślę...',
    findingProducts: 'Wyszukiwanie produktów...',
    aiOverviewLabel: 'Podsumowanie AI',
    a11yCloseFullScreen: 'Zamknij pełny ekran',
    a11yEnableMute: 'Włącz dźwięk głosowy',
    a11yToggleMute: 'Wycisz dźwięk głosowy',
  },
  ko: {
    seeResults: '결과 보기',
    noQueryProvided: '검색어가 제공되지 않았습니다.',
    gettingOverview: '생각 중...',
    findingProducts: '상품 찾는 중...',
    aiOverviewLabel: 'AI 요약',
    a11yCloseFullScreen: '전체 화면 닫기',
    a11yEnableMute: '음성 출력 켜기',
    a11yToggleMute: '음성 출력 음소거',
  },
  ja: {
    seeResults: '結果を見る',
    noQueryProvided: '検索クエリが指定されていません。',
    gettingOverview: '考え中...',
    findingProducts: '商品を検索中...',
    aiOverviewLabel: 'AI概要',
    a11yCloseFullScreen: 'フルスクリーンを閉じる',
    a11yEnableMute: '音声出力をオンにする',
    a11yToggleMute: '音声出力をミュート',
  },
  th: {
    seeResults: 'ดูผลลัพธ์',
    noQueryProvided: 'ไม่มีการระบุคำค้นหา',
    gettingOverview: 'กำลังคิด...',
    findingProducts: 'กำลังค้นหาสินค้า...',
    aiOverviewLabel: 'ภาพรวมจาก AI',
    a11yCloseFullScreen: 'ปิดเต็มหน้าจอ',
    a11yEnableMute: 'เปิดเสียงพูด',
    a11yToggleMute: 'ปิดเสียงพูด',
  },
  zh: {
    seeResults: '查看结果',
    noQueryProvided: '未提供搜索查询。',
    gettingOverview: '正在思考...',
    findingProducts: '正在查找商品...',
    aiOverviewLabel: 'AI概览',
    a11yCloseFullScreen: '关闭全屏',
    a11yEnableMute: '取消静音语音输出',
    a11yToggleMute: '静音语音输出',
  },
};

export const DEFAULT_TEXTS: LanguagePack = withEnglishFallback(mergeLanguagePacks(WIDGET_TEXTS, EMBEDDED_ENTRY_TEXTS));

// Reuses embedded-shopping-assistant's fully-populated customizations (product card, buttons,
// generalLayout colors, chat defaults) so the prompt box and the chat drawer look the same as that
// widget out of the box, plus shopping-assistant's `popup` for the basic entry's trigger.
export const DEFAULT_CUSTOMIZATIONS: WidgetConfig['customizations'] = {
  ...ESA_DEFAULT_CUSTOMIZATIONS,
  // The launcher entry's buttons (and the image-entry screen's) paint `bg-buttonSecondary` and draw their icons in
  // generalLayout.fontColor. embedded-shopping-assistant's secondary background is black, which swallows the black icons,
  // so take the standalone search launcher's background instead. Only the BACKGROUND changes: embedded's "See Results"
  // button reads buttons.secondary.fontColor, which stays embedded's.
  buttons: {
    ...ESA_DEFAULT_CUSTOMIZATIONS.buttons,
    primary: ESA_DEFAULT_CUSTOMIZATIONS.buttons?.primary ?? {
      fontColor: '#000000',
      fontColorDark: '#616161',
      backgroundColor: '#FFFFFF',
      backgroundColorDark: '#FFFFFF',
    },
    secondary: {
      fontColor: ESA_DEFAULT_CUSTOMIZATIONS.buttons?.secondary?.fontColor ?? '#374151',
      fontColorDark: ESA_DEFAULT_CUSTOMIZATIONS.buttons?.secondary?.fontColorDark ?? '#F5F5F5',
      backgroundColor: AI_SEARCH_LAUNCHER_CUSTOMIZATIONS.buttons?.secondary?.backgroundColor ?? '#FFFFFF',
      backgroundColorDark: AI_SEARCH_LAUNCHER_CUSTOMIZATIONS.buttons?.secondary?.backgroundColorDark ?? '#FFFFFF',
    },
  },
  aiAssistant: {
    chatPosition: 'right',
    promptBox: {
      suggestedQuestions: [],
      maxSuggestedQuestions: 5,
      findSimilar: {
        enabled: false,
        message: 'find similar products',
      },
    },
    // The launcher entry: same defaults as ai-search-launcher's `launcher`.
    launcher: AI_SEARCH_LAUNCHER_CUSTOMIZATIONS.launcher,
  },
  // Used by the launcher entry's full-screen chat (breadcrumb pills, image entry screen gallery).
  breadcrumbTrail: AI_SEARCH_LAUNCHER_CUSTOMIZATIONS.breadcrumbTrail,
  imageUpload: AI_SEARCH_LAUNCHER_CUSTOMIZATIONS.imageUpload,
  // shopping-assistant's trigger button, except that a logo (`triggerIcon.url`) is shown as-is: its black/white tint
  // would paint an opaque image or GIF as a solid box. Set `color`/`colorDark` to tint a mono logo on purpose; they
  // also colour the default icon, which falls back to the generalLayout font colours while they are unset.
  popup: {
    position: SHOPPING_ASSISTANT_CUSTOMIZATIONS.popup?.position ?? 'left',
    triggerIcon: {
      ...SHOPPING_ASSISTANT_CUSTOMIZATIONS.popup?.triggerIcon,
      hide: SHOPPING_ASSISTANT_CUSTOMIZATIONS.popup?.triggerIcon?.hide ?? false,
      layout: SHOPPING_ASSISTANT_CUSTOMIZATIONS.popup?.triggerIcon?.layout ?? 'ICON',
      color: 'DEFAULT_ICON_COLOR',
      colorDark: 'DEFAULT_ICON_COLOR',
    },
  },
  chatbot: {
    ...SHOPPING_ASSISTANT_CUSTOMIZATIONS.chatbot,
    ...ESA_DEFAULT_CUSTOMIZATIONS.chatbot,
    // One conversation per placement, restored after a reload whichever entry it was started from
    // (reachable from the basic or launcher entry, or by asking something in the prompt box). Turn off with chatbot.persistChatEnabled: false.
    persistChatEnabled: true,
    voiceEnabled: false,
    startMuted: true,
    // The launcher entry's full screen: single-column chat ('splitlayout' adds the products pane).
    layout: 'chatlayout',
  },
};
