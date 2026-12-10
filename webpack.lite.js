// Widgets built with lighter replacements for some libraries, to reduce their bundle size. All other widgets are unchanged.
// Widget code is unchanged too: it still imports `react`, `react-dom`, `react-intl`, `react-dropzone`, `react-responsive` and HeroUI; these webpack
// aliases point those imports at the replacements at build time.
//
// - React -> Preact (`preact/compat`): ~35 KB gzip.
//   Set `use_react=true` to build with React instead:       export use_react=true && npm run start:ai-assistant
// - react-intl -> src/common/locales/intl-lite.tsx (same IntlProvider / useIntl().formatMessage API): ~16 KB gzip.
//   Set `use_react_intl=true` to build with react-intl instead: export use_react_intl=true && npm run start:ai-assistant
// - react-dropzone -> src/common/components/dropzone-lite.ts (same useDropzone API as FileDropzone uses): ~15 KB gzip.
//   Set `use_react_dropzone=true` to build with react-dropzone instead.
// - @heroui/input + @heroui/system -> src/common/components/heroui-lite/ (same Input / Textarea / HeroUIProvider), which
//   drops React Aria: ~22 KB gzip. Set `use_heroui_input=true` to build with HeroUI's instead.
// - react-responsive -> src/common/components/hooks/react-responsive-lite.ts (same useMediaQuery for minWidth / maxWidth):
//   ~1.7 KB gzip. Set `use_react_responsive=true` to build with react-responsive instead.
// - HeroUI's own imports of @heroui/shared-utils -> src/common/build-shims/heroui-shared-utils.ts, which leaves out a copy of
//   React that @heroui/shared-utils 2.1.3 bundles inside itself: ~2.6 KB gzip. Set `use_heroui_shared_utils=true` to skip it.
const path = require('path');

const LITE_WIDGETS = [
  'official-widgets/ai-assistant',
  'official-widgets/shopping-assistant',
  'official-widgets/embedded-shopping-assistant',
  'official-widgets/ai-search-launcher',
];

const PREACT_ALIASES = {
  'react$': 'preact/compat',
  'react-dom$': 'preact/compat',
  'react-dom/client$': 'preact/compat/client',
  'react-dom/test-utils$': 'preact/test-utils',
  'react/jsx-runtime$': 'preact/jsx-runtime',
  'react/jsx-dev-runtime$': 'preact/jsx-dev-runtime',
};

const INTL_LITE_ALIASES = {
  'react-intl$': path.resolve(__dirname, 'src/common/locales/intl-lite.tsx'),
};

const DROPZONE_LITE_ALIASES = {
  'react-dropzone$': path.resolve(__dirname, 'src/common/components/dropzone-lite.ts'),
};

const REACT_RESPONSIVE_LITE_ALIASES = {
  'react-responsive$': path.resolve(__dirname, 'src/common/components/hooks/react-responsive-lite.ts'),
};

const HEROUI_INPUT_LITE_ALIASES = {
  '@heroui/input$': path.resolve(__dirname, 'src/common/components/heroui-lite/input.tsx'),
  '@heroui/system$': path.resolve(__dirname, 'src/common/components/heroui-lite/system.tsx'),
};

// `resolve` on a rule applies to the requests made BY the matched module, i.e. HeroUI packages' own imports
// (not @heroui/shared-utils itself, nor the shim, which imports the real package).
const HEROUI_SHARED_UTILS_RULE = {
  test: /node_modules[\\/]@heroui[\\/](?!shared-utils[\\/])[^\\/]+[\\/]dist[\\/]/,
  resolve: {
    alias: {
      '@heroui/shared-utils$': path.resolve(__dirname, 'src/common/build-shims/heroui-shared-utils.ts'),
    },
  },
};

// Whether the widget is built with heroui-lite (tailwind.config.js then skips HeroUI's input styles).
const usesHeroUIInputLite = (widgetDir, env = process.env) => LITE_WIDGETS.includes(widgetDir) && env.use_heroui_input !== 'true';

// webpack `resolve.alias` entries for the widget being built (empty for all other widgets).
const getLiteAliases = (widgetDir, env = process.env) => {
  if (!LITE_WIDGETS.includes(widgetDir)) {
    return {};
  }
  return {
    ...(env.use_react === 'true' ? {} : PREACT_ALIASES),
    ...(env.use_react_intl === 'true' ? {} : INTL_LITE_ALIASES),
    ...(env.use_react_dropzone === 'true' ? {} : DROPZONE_LITE_ALIASES),
    ...(usesHeroUIInputLite(widgetDir, env) ? HEROUI_INPUT_LITE_ALIASES : {}),
    ...(env.use_react_responsive === 'true' ? {} : REACT_RESPONSIVE_LITE_ALIASES),
  };
};

// The @heroui/shared-utils version the shim was written for (heroui-shared-utils.spec.ts checks the installed one).
// With any other version the rule is skipped, so an upgrade can't silently pair the shim with a changed package.
const HEROUI_SHARED_UTILS_SHIM_VERSION = '2.1.3';
const installedHeroUISharedUtilsVersion = () => require('@heroui/shared-utils/package.json').version;

// Extra webpack `module.rules` for the widget being built (empty for all other widgets).
const getLiteRules = (widgetDir, env = process.env, sharedUtilsVersion = installedHeroUISharedUtilsVersion()) => {
  if (!LITE_WIDGETS.includes(widgetDir) || env.use_heroui_shared_utils === 'true') {
    return [];
  }
  if (sharedUtilsVersion !== HEROUI_SHARED_UTILS_SHIM_VERSION) {
    console.warn(`[webpack.lite] @heroui/shared-utils is ${sharedUtilsVersion}, but its shim was written for ${HEROUI_SHARED_UTILS_SHIM_VERSION}: `
      + 'building without the shim. Check src/common/build-shims/heroui-shared-utils.ts (see its TODO).');
    return [];
  }
  return [HEROUI_SHARED_UTILS_RULE];
};

// The webpack `module` config from webpack.util.js with the widget's extra rules added. For these widgets, importing
// a name a module doesn't export (e.g. `FormattedMessage` from `react-intl`, which intl-lite doesn't have) fails the
// build, instead of a webpack warning and a crash in the browser.
const withLiteRules = (webpackModule, widgetDir, env = process.env) => {
  if (!LITE_WIDGETS.includes(widgetDir)) {
    return webpackModule;
  }
  return {
    ...webpackModule,
    parser: {
      ...webpackModule.parser,
      javascript: { ...webpackModule.parser?.javascript, exportsPresence: 'error' },
    },
    rules: [...getLiteRules(widgetDir, env), ...webpackModule.rules],
  };
};

module.exports = { HEROUI_SHARED_UTILS_SHIM_VERSION, LITE_WIDGETS, getLiteAliases, getLiteRules, usesHeroUIInputLite, withLiteRules };
