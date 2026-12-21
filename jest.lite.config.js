// Runs the chatbot widgets' specs the way those widgets are built for production: with Preact and the lighter library
// replacements from webpack.lite.js instead of React, react-intl, react-dropzone, react-responsive and HeroUI's input
// (`npm run test:lite`). The main jest.config.js runs every spec with the real libraries, so this one catches regressions
// that only happen in the lite build.
//
// The module mappings come from webpack.lite.js itself, so they can't drift from the build. Not mapped: the
// `@heroui/shared-utils` shim, which webpack only applies to HeroUI packages' own imports (it only removes a bundled
// copy of React and has its own spec).
const baseConfig = require('./jest.config');
const { LITE_WIDGETS, getLiteAliases } = require('./webpack.lite');

// webpack's exact-match aliases (`react$`) as Jest module mappings (`^react$`).
const toModuleNameMapper = (aliases) => Object.fromEntries(
  Object.entries(aliases).map(([request, target]) => [`^${request.replace(/\$$/, '').replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$`, target]),
);

module.exports = {
  ...baseConfig,
  // Same aliases for every lite widget; the env flags (`use_react=true`, ...) work here as in the build.
  moduleNameMapper: {
    ...toModuleNameMapper(getLiteAliases(LITE_WIDGETS[0])),
    ...baseConfig.moduleNameMapper,
  },
  // jsdom picks packages' "browser" entry, which for Preact is an ES module Jest can't load; use the CommonJS one.
  testEnvironmentOptions: { customExportConditions: ['node', 'require', 'default'] },
  setupFilesAfterEnv: [...(baseConfig.setupFilesAfterEnv || []), './jest-setup.lite.ts'],
  testMatch: LITE_WIDGETS.map((widgetDir) => `<rootDir>/src/${widgetDir}/**/*.spec.{ts,tsx}`),
  // Snapshots are written by the main run (with React); Preact renders the same DOM, so they are compared, not rewritten.
  ci: true,
  collectCoverage: false,
};
