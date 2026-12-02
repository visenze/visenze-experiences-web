import * as fs from 'fs';
import * as path from 'path';
import { render } from '@testing-library/react';
import { createIntl as createReactIntl } from 'react-intl';
import { createIntl, IntlProvider, useIntl } from './intl-lite';

type Values = Record<string, string | number | boolean | null | undefined>;

// Formats one message with both react-intl and intl-lite.
const formatBoth = (message: string, values?: Values, descriptor: { id?: string; defaultMessage?: string } = { id: 'm' }): [string, string] => {
  const messages: Record<string, string> = message === '' ? {} : { m: message };
  const real = createReactIntl({ locale: 'en', defaultLocale: 'en', messages, onError: () => undefined });
  const lite = createIntl('en', messages, 'en');
  return [String(real.formatMessage(descriptor, values)), lite.formatMessage(descriptor, values)];
};

// Every text of every widget, in every language.
const loadAllWidgetTexts = (): { where: string; message: string }[] => {
  const root = path.resolve(__dirname, '../../official-widgets');
  const all: { where: string; message: string }[] = [];
  fs.readdirSync(root).forEach((widget) => {
    const file = path.join(root, widget, 'default-config.ts');
    if (!fs.existsSync(file)) {
      return;
    }
    const packs = jest.requireActual<{ DEFAULT_TEXTS?: Record<string, Record<string, string>> }>(file).DEFAULT_TEXTS ?? {};
    Object.entries(packs).forEach(([locale, texts]) => {
      Object.entries(texts).forEach(([id, message]) => all.push({ where: `${widget}/${locale}/${id}`, message }));
    });
  });
  return all;
};

describe('intl-lite', () => {
  describe('matches react-intl', () => {
    const texts = loadAllWidgetTexts();

    it('loads the widgets texts', () => {
      expect(texts.length).toBeGreaterThan(1000);
    });

    it('for every widget text, without values, with string values and with numeric values', () => {
      const mismatches: string[] = [];
      texts.forEach(({ where, message }) => {
        const names = Array.from(message.matchAll(/\{\s*([^\s{}',#]+)\s*\}/g), (m) => m[1]);
        const stringValues = Object.fromEntries(names.map((name) => [name, `<${name}>`]));
        const numberValues = Object.fromEntries(names.map((name, i) => [name, i * 1000]));
        [undefined, stringValues, numberValues].forEach((values) => {
          const [real, lite] = formatBoth(message, values);
          if (real !== lite) {
            mismatches.push(`${where}: react-intl ${JSON.stringify(real)} vs intl-lite ${JSON.stringify(lite)}`);
          }
        });
      });
      expect(mismatches).toEqual([]);
    });

    it.each<[string, string, Values | undefined]>([
      ['plain text', 'Hello world', undefined],
      ['an argument', 'Found {count} products', { count: 12 }],
      ['zero', '{count} results', { count: 0 }],
      ['NaN', '{count} results', { count: Number.NaN }],
      ['null and undefined values', 'a{x}b{y}c', { x: null, y: undefined }],
      ['false', 'a{x}b', { x: false }],
      ['spaces inside the braces', 'Hi { name }!', { name: 'Ann' }],
      ['an apostrophe in text', "I'll find it for {name}", { name: 'you' }],
      ['a doubled apostrophe, with values', "It''s {x}", { x: 'ok' }],
      ['a doubled apostrophe, without values', "It''s here", undefined],
      ['a quoted brace, with values', "Use '{x}' literally, {x}", { x: 'X' }],
      ['a quoted brace, without values', "Use '{x}' literally", undefined],
      ['a missing value', 'Hi {name}, {other}', { name: 'Ann' }],
      ['an argument without values', 'Hi {name}', undefined],
      ['a stray closing brace', 'a } b {x}', { x: 1 }],
      ['an unclosed brace', 'a { b', { x: 1 }],
    ])('for %s', (_, message, values) => {
      const [real, lite] = formatBoth(message, values);
      expect(lite).toBe(real);
    });

    it('for a missing translation: defaultMessage, else the id', () => {
      expect(formatBoth('', undefined, { id: 'm', defaultMessage: 'Default {x}' })).toEqual(['Default {x}', 'Default {x}']);
      expect(formatBoth('', { x: 1 }, { id: 'm', defaultMessage: 'Default {x}' })).toEqual(['Default 1', 'Default 1']);
      expect(formatBoth('', undefined, { id: 'm' })).toEqual(['m', 'm']);
    });
  });

  describe('IntlProvider / useIntl', () => {
    const Label = ({ id, values }: { id: string; values?: Values }): JSX.Element => {
      const intl = useIntl();
      return <span>{intl.formatMessage({ id }, values)}</span>;
    };

    it('provides the locale and messages to useIntl', () => {
      const { container } = render(
        <IntlProvider locale='fr' defaultLocale='en' messages={{ greet: 'Bonjour {name}' }}>
          <Label id='greet' values={{ name: 'Ann' }} />
        </IntlProvider>,
      );
      expect(container.textContent).toBe('Bonjour Ann');
    });

    it('throws a clear error without a provider, like react-intl', () => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      expect(() => render(<Label id='greet' />)).toThrow('Could not find required `intl` object');
      jest.restoreAllMocks();
    });
  });
});
