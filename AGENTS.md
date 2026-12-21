## Overview

A collection of Rezolve-powered product-search/recommendation **widgets** for e-commerce websites. Each widget is built and distributed as a **standalone bundle**, but they share a large body of common code (client, components, types, customization/localization machinery). Stack: React 18, HeroUI (formerly NextUI), Tailwind CSS, TypeScript, Webpack.

## Commands

Everything is keyed by widget. The build/dev scripts set `widget_dir` then invoke Webpack. Replace `<widget>` with a folder name from `src/official-widgets/` (e.g. `similar-search`, `camera-search`, `recommend-me`).

```sh
npm run start:<widget>     # webpack-dev-server at http://localhost:8080 (uses index-dev.tsx + index.html)
npm run build:<widget>     # production bundle -> dist/<widget_name>/
npm run build              # build ALL widgets
npm run build:staging      # build all with build=staging

npm test                   # jest (sets unit_test=true); runs all *.spec.ts(x)
npm run test:watch         # jest --watch
npm run test:lite          # the chatbot widgets' specs with Preact + lite libraries (jest.lite.config.js)
npx jest path/to/file.spec.tsx              # run a single test file
npx jest -t "test name substring"           # run tests matching a name

npm run lint               # eslint ./src
npm run lint:fix           # eslint --fix ./src
npm run type-check         # tsc -p tsconfig.json (no emit check)
npm run prettier:fix       # prettier --write ./src
```

Pre-commit: Husky runs `lint-staged` → eslint on staged `.{js,jsx,ts,tsx}`. The production webpack build also runs ESLint as a plugin with `failOnError: true`, so lint errors break the build.

## Local development of a widget

1. Put your app key + placement ID into `src/official-widgets/<widget>/dev-configs.ts` (`devConfigs.appSettings`).
2. Set widget-specific `data-*` attributes on the selector in `src/official-widgets/<widget>/index.html` (e.g. `data-url` / `data-pid`).
3. `npm run start:<widget>`. Dev server hot-reloads changes under `src/official-widgets/<widget>`.

`shouldRetrieveFieldsMapping = true` in `dev-configs.ts` fetches catalog field mappings from the backend at startup; otherwise `devFieldMappings` is used.

## Architecture

### Widget entry & initialization flow
Each widget folder has a parallel pair of entry points sharing one `App`:
- **`index.tsx`** (production): registers the widget on `window.visenzewigmixwidget[wigmix_<type>][version]` exposing `initWidget` (built by `initWidgetFactory`) and `deepMerge`. The hosting page calls `initWidget(config, fieldMappings)`.
- **`index-dev.tsx`** (dev): calls `devInitWidget(...)` directly with local `devConfigs`, and exposes the client as `window.widget`.

Both live in `src/common/client/initialization.ts`. Key steps in `init()`:
1. `isPlacementSkippable()` — bail if `?visenzeSkipPlacements=` matches.
2. `deepMerge(initConfig, { ...DEFAULT_CONFIGS, customizations })` — config layering (overrides win; arrays replace, objects merge).
3. `setCssVariables()` — translates `config.customizations` (fonts, colors, borders, dark mode) into `--wigmix-*` CSS custom properties on `:root`.
4. `populateProductDetailsAndAttrsToGet()` — merges backend field mappings into `displaySettings.productDetails` and derives `searchSettings.attrs_to_get`.
5. `getWidgetClient()` — builds the `WidgetClient` (wraps `visearch-javascript-sdk`) and fires a `SESSION_INIT` tracking event.

`render()` mounts React via `createRoot` into the element(s) matched by `displaySettings.cssSelector` (default `.ps-widget-<placementId>`). `isMultiRender` decides single vs. all matching elements. The client exposes `rerender(selector?)` and `renderMissing()` for re-mounting.

### Endpoint resolution (cloud vs legacy)
Which Rezolve domain a widget talks to is decided by precedence **manual endpoint (`window.visenzeConfigs[placementId].appSettings.endpoint`) > `appSettings.cloud` (`'aws'`/`'azure'`) > API-provided `appSettings.endpoint` > `LEGACY_ENDPOINT`**. SDK-routed calls get this by passing `cloud` to `visearch.setKeys` in `widget-client.ts` (omitting `endpoint` so the SDK resolves the cloud domain + paths). Direct `fetch()` sites that bypass the SDK (shoppable-gallery browse, dev field-mapping fetch) use the `src/common/client/endpoint.ts` helpers (`resolveBaseEndpoint`, `usesCloudPaths`, `getManualEndpoint`) which mirror the same precedence and the SDK's cloud→domain map. Setting `cloud` is additive and backwards-compatible — see `docs/adr/0001-dynamic-cloud-endpoints.md`.

### Multisearch API routing (`msApiId`)
Multisearch-based widgets can route to the regular multisearch, complementary, or outfit-recommendations SDK method through `WidgetClient.multisearchRouter()`. The route is resolved once in `src/common/client/widget-client.ts` using `resolveMsApiType()` from `src/common/client/ms-api.ts`. Precedence is **manual `msApiId` (`window.visenzeConfigs[placementId].appSettings.msApiId`) > API-provided `appSettings.msApiId` > regular multisearch**. Blank manual values are treated as unset so the API-provided value can still apply. Current widget usage: `in-page-carousel-v3` routes recommendation multisearch through `WidgetClient.multisearchRouter()`, and `similar-search` opts in via `useImageMultisearch({ routeByMsApiId: true })`; camera-search and slide-out-drawer intentionally keep their existing direct routing, and `shop-the-look-v2` always calls the outfit-recommendations API directly (`useRecommendationMultiSearch({ useOutfitReference: true })`), ignoring `msApiId`.

### Rendering wrapper chain
`App` (per widget) → `AppWrapper` (`src/common/components/app-wrapper.tsx`) → `ShadowWrapper` → `IntlProvider` → widget screen components.
- `AppWrapper` holds the live config in React state and registers callbacks on the client: `registerConfigUpdater`, `registerDarkModeToggler`, `registerLocaleUpdater`. It provides everything via `WidgetDataContext` (`widgetConfig`, `widgetClient`, `darkMode`, `locale`). A module-level `configInternalExt` is a deliberate workaround so dark-mode/locale togglers see the latest config.
- `ShadowWrapper` renders the widget inside a **Shadow DOM** for style isolation.

### Style isolation (important)
Styles are injected into a per-widget Shadow DOM, not the page. `webpack.util.js` defines a custom `style-loader` insert function that creates `<div id="vi_template__<widget>">` with an open shadow root and appends styles as `vi_style__<widget>__<version>`. CSS Modules use the `vi_[name]__[local]` / `vi_[name]__[local]` naming. When touching styling/build, preserve this isolation scheme.

### Lighter libraries for the chatbot widgets (bundle size)
`ai-assistant`, `shopping-assistant`, `embedded-shopping-assistant` and `ai-search-launcher` are built with lighter replacements for five libraries (plus one HeroUI build fix); all other widgets are unchanged. The code is unchanged too and still imports `react` / `react-dom` / `react-intl` / `react-dropzone` / `react-responsive` / `@heroui/input` / `@heroui/system`: `webpack.lite.js` (`LITE_WIDGETS`, `getLiteAliases`) aliases those imports in both `webpack.config.js` and `webpack.dev.js`.
- **Preact** (`preact/compat`) instead of React: ~35 KB gzip. `use_react=true` builds with React instead (`export use_react=true && npm run start:ai-assistant`).
- **`src/common/locales/intl-lite.tsx`** instead of react-intl: ~16 KB gzip. Same `IntlProvider` / `useIntl().formatMessage` API, `{name}` arguments plus ICU plural / selectordinal / select / number / date / time (formatted with the browser's `Intl`; no number / date skeletons, no rich text); `intl-lite.spec.tsx` checks its output against react-intl for every widget text and for ICU messages in every widget language. Only use those two react-intl APIs in code these widgets share. `use_react_intl=true` builds with react-intl instead.
- **`src/common/components/dropzone-lite.ts`** instead of react-dropzone: ~15 KB gzip. Same `useDropzone({ accept, onDrop, disabled })` / `getRootProps` / `getInputProps` API that `FileDropzone` uses; `dropzone-lite.spec.tsx` runs the same behaviour tests against both. Only use those options in `FileDropzone`. `use_react_dropzone=true` builds with react-dropzone instead.
- **`src/common/components/heroui-lite/`** instead of `@heroui/input` and `@heroui/system`, which drops React Aria: ~22 KB gzip. Same `Input` / `Textarea` (`value`, `placeholder`, `onChange`, `onKeyDown`, `startContent` / `endContent`, `size` 'md' | 'lg', `classNames`, `minRows` / `maxRows`) and `HeroUIProvider`, rendering HeroUI's DOM, `data-slot`s and classes; `input.spec.tsx` compares both. No `label` / `description` / `errorMessage` / `isClearable` / validation: use only those props in code these widgets share. `tailwind.config.js` skips HeroUI's input styles for these widgets and scans `heroui-lite/` only for them. `use_heroui_input=true` builds with HeroUI's instead.
- **`src/common/components/hooks/react-responsive-lite.ts`** instead of react-responsive: ~1.7 KB gzip. Same `useMediaQuery` for `minWidth` / `maxWidth` / `query` (what `use-breakpoint.ts` passes; the config's `ViewportWidth` only allows the two widths) and a `Context` for a fixed `width`, as the widget specs use; `react-responsive-lite.spec.tsx` runs the same tests against both. `use_react_responsive=true` builds with react-responsive instead.
- **`src/common/build-shims/heroui-shared-utils.ts`** for HeroUI packages' own imports of `@heroui/shared-utils` (a rule from `getLiteRules` / `withLiteRules`, not a global alias): @heroui/shared-utils 2.1.3 bundles a copy of React inside itself, which the shim leaves out: ~2.6 KB gzip. Same exports (`heroui-shared-utils.spec.ts` compares them with the package). `use_heroui_shared_utils=true` skips it.

`npm test` runs every spec with React, react-intl, react-dropzone, react-responsive and HeroUI. `npm run test:lite` (`jest.lite.config.js`, also in CI) runs the four widgets' own specs again the way they ship: with the `webpack.lite.js` aliases. Its `jest-setup.lite.ts` only makes the test tools behave under Preact as under React (`act` settling promises, `fireEvent.change` also firing `input`, no clicks on disabled controls, effects on a microtask). Preact differences to keep in mind in code these widgets use:
- HeroUI / React Aria re-wrap keyboard events, and under Preact the copy loses `key` / `code` / `shiftKey`: read them from `e.nativeEvent` in `onKeyDown` handlers on HeroUI inputs.
- A `ref` on a function component that does not forward it gets the component object (React gives `null`): test mocks of ref-taking components must use `forwardRef`.
- `useId()` is only unique within one root (every root starts at `P0-0`; React's ids are unique page-wide): never use it as a key outside the DOM, e.g. for a session or store.

### Shared code (`src/common/`)
- `wigmix-core.ts` — the canonical type module. `WidgetType` enum (source of truth for all widget types), `WidgetConfig` (heavily JSDoc'd config schema), `WidgetClient`, `RecursivePartial<T>`, color/font/border types.
- `client/` — `initialization.ts`, `widget-client.ts` (ViSearch SDK wrapper, events, search/recommendation calls), `endpoint.ts` (resolves the API base domain + cloud-vs-legacy paths; see endpoint resolution below).
- `components/` — shared UI: `app-wrapper`, `shadow-wrapper`, `product-card/ProductCard.tsx`, `crop/`, `hotspots/`, `modal/`, `popup-trigger-button/`, providers, hooks (`hooks/use-*` for multisearch/autocomplete/recommendations/breakpoints).
- `locales/` — i18n language packs (used with `react-intl`).
- `types/` — contexts, tracking constants, function types.
- `default-configs.ts`, `constants.ts` — shared defaults and `LEGACY_ENDPOINT`.

### Per-widget structure
`src/official-widgets/<widget>/`: `index.tsx`, `index-dev.tsx`, `app.tsx`, `default-config.ts` (`DEFAULT_CUSTOMIZATIONS`, `DEFAULT_TEXTS`), `dev-configs.ts`, `index.html`, `<widget>.tsx` (main component), `components/`, `screens/`, plus `*.spec.tsx` + `__snapshots__/`.

## Versioning
`src/version.js` is the single source of truth for the widget version; it flows into bundle filenames (`<env>.wigmix_<name>.<version>.js`), the `window.visenzewigmixwidget` registry key, and shadow-style IDs. Bumping the version changes the published artifact namespace. See `docs/versioning.md`.

## Conventions enforced by lint/tsconfig
- TS is `strict` with extras: `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature` (use bracket access for index signatures, e.g. `element.dataset['url']`), `noImplicitOverride`.
- ESLint: Airbnb base + `@typescript-eslint` strict. Required: single quotes, semicolons, trailing commas (multiline), explicit function return types (`@typescript-eslint/explicit-function-return-type`), `import/order` alphabetized with no blank lines between groups, `consistent-type-imports` (`import type`). Max line length 180. `no-console` allows only `warn`/`error`.
- Tailwind lint rules active (`enforces-shorthand`, `no-contradicting-classname`).

## Testing notes
- Jest + jsdom + Testing Library. `jest.config.js` mocks `.css`/`.scss` via `mocks/empty-mock.ts`; setup in `jest-setup.ts`.
- Widget specs use snapshots (`*.spec.tsx.snap`) — update intentionally with `npx jest <file> -u` when output legitimately changes.
- Coverage is collected by default and excludes `app.tsx`, `index.tsx`, `index-dev.tsx`, `dev-configs.ts`.

## Further docs
`docs/integration.md` (how host pages embed widgets via `.ps-widget-<id>` + snippet, incl. the `cloud` option), `docs/customization.md` (the `customizations` config), `docs/versioning.md`, `docs/widget-init-flow.md` (boot flow + when the endpoint is read), `docs/adr/` (architecture decision records). `README.md` has the quick-start.
