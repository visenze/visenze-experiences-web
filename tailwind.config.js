const { heroui } = require('@heroui/theme');
const defaultTheme = require('tailwindcss/defaultTheme');
const { usesHeroUIInputLite } = require('./webpack.lite');

const widgetType = process.env.widget_dir;
// The chatbot widgets use src/common/components/heroui-lite instead of @heroui/input (see webpack.lite.js).
const herouiInputLite = usesHeroUIInputLite(widgetType);

// Here, the HeroUI packages needed by different widget types are specified
// so that unused packages are not unnecessarily included and increasing bundle size.
// skeleton is needed everywhere as it is part of product card.
const herouiPackagesForOfficialWidgets = {
  'official-widgets/camera-search': 'input|listbox|skeleton',
  'official-widgets/similar-search': 'input|listbox|skeleton',
  'official-widgets/shopping-assistant': 'input|skeleton',
  'official-widgets/recommend-me': 'input|skeleton',
  'official-widgets/more-like-this': 'skeleton',
  'official-widgets/shop-the-look': 'skeleton',
  'official-widgets/shop-the-look-v2': 'skeleton',
  'official-widgets/embedded-grid': 'skeleton',
  'official-widgets/shoppable-lookbook': 'skeleton',
  'official-widgets/shoppable-gallery': 'skeleton|spinner',
  'official-widgets/icon-triggered-grid': 'skeleton',
  'official-widgets/search-bar': 'input|listbox|skeleton',
  'official-widgets/embedded-search-results': 'accordion|checkbox|input|skeleton|slider|spinner',
  'official-widgets/ai-assistant': 'input|skeleton',
  'official-widgets/embedded-shopping-assistant': 'input|skeleton',
  'official-widgets/ai-search-launcher': 'input|skeleton',
};

const herouiPackagesForWidget = (herouiPackagesForOfficialWidgets[widgetType]
  // If not found, bundle all available packages as fallback.
  || 'accordion|checkbox|input|listbox|skeleton|slider|spinner')
  .split('|')
  // heroui-lite's input has only the classes it renders, so it doesn't need HeroUI's input styles (every variant and size).
  .filter((pkg) => !(herouiInputLite && pkg === 'input'))
  .join('|');

// Only scan the widget being built (plus shared code) so other widgets' classes are not bundled.
// Without a widget_dir (e.g. editor tooling), scan everything.
// heroui-lite is only scanned for the widgets built with it, so its classes don't reach the other widgets.
const sourceContent = widgetType
  ? [
    './src/common/**/*.{html,js,ts,jsx,tsx}',
    `./src/${widgetType}/**/*.{html,js,ts,jsx,tsx}`,
    ...(herouiInputLite ? [] : ['!./src/common/components/heroui-lite/**']),
    // Build-only code with no markup: words in it (e.g. `capitalize`) would otherwise become CSS classes.
    '!./src/common/build-shims/heroui-shared-utils*',
  ]
  : ['./src/**/*.{html,js,ts,jsx,tsx}'];

const getFontObj = (configName) => {
  const deviceTypes = ['mobile', 'tablet', 'desktop'];
  const targetElements = ['heading', 'body', 'productCardTitle', 'productCardSecondaryTitle', 'productCardPrice', 'productCardOriginalPrice', 'productCardDiscount'];
  const fontSizeObj = {};

  deviceTypes.forEach(deviceType => {
    targetElements.forEach(targetElement => {
      fontSizeObj[`${deviceType}-${targetElement}`] = `var(--wigmix-${deviceType}-${targetElement}-${configName})`;
    });
  });

  return fontSizeObj;
};

const getColorObj = (configName) => {
  const colorNames = ['primary', 'buttonPrimary', 'buttonSecondary', 'buttonIcon', 'breadcrumbActive', 'breadcrumbInactive', 'inputBarMenuPanel'];
  const colorObj = {};

  colorNames.forEach(colorName => {
    colorObj[`${colorName}`] = `var(--wigmix-${configName}-${colorName})`;
  });

  return colorObj;
};

// Convert all rem units to px units
function remToPx(input, fontSize = 16) {
  if (input == null) {
    return input;
  }
  switch (typeof input) {
    case 'object':
      if (Array.isArray(input)) {
        return input.map((val) => remToPx(val, fontSize));
      }
      const ret = {};
      for (const key in input) {
        ret[key] = remToPx(input[key], fontSize);
      }
      return ret;
    case 'string':
      return input.replace(
        /(\d*\.?\d+)rem$/,
        (_, val) => `${parseFloat(val) * fontSize}px`,
      );
    case 'function':
      return eval(input.toString().replace(
        /(\d*\.?\d+)rem/g,
        (_, val) => `${parseFloat(val) * fontSize}px`,
      ));
    default:
      return input;
  }
}

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    ...sourceContent,
    `./node_modules/@heroui/theme/dist/components/(${herouiPackagesForWidget}).js`,
  ],
  theme: {
    ...remToPx(defaultTheme),
    extend: {
      textColor: getColorObj('text'),
      backgroundColor: getColorObj('background'),
      fontSize: getFontObj('fontSize'),
      fontWeight: getFontObj('fontWeight'),
      borderWidth: {
        'width-productCard': 'var(--wigmix-border-width-productCard)',
        'width-searchBar': 'var(--wigmix-border-width-searchBar)',
      },
      borderColor: {
        'color-productCard': 'var(--wigmix-border-color-productCard)',
        'color-searchBar': 'var(--wigmix-border-color-searchBar)',
      },
      borderRadius: {
        'radius-productCard': 'var(--wigmix-border-radius-productCard)',
        'radius-searchBar': 'var(--wigmix-border-radius-searchBar)',
      },
      height: {
        108: '432px',
      },
      spacing: {
        '19/20': '95%',
        '9/10': '90%',
        '7/10': '70%',
        '13/20': '65%',
        '11/20': '55%',
        '7/20': '35%',
        '3/10': '30%',
        '1/5': '20%',
        '3/20': '15%',
        '1/8': '12.5%',
      },
      boxShadow: {
        'around': '0 0 2000px 2000px rgba(0, 0, 0, 0.25)',
      },
    },
  },
  darkMode: 'class',
  plugins: [heroui()],
};
