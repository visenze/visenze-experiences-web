import * as fs from 'fs';
import * as path from 'path';
import { render } from '@testing-library/react';
import { createIntl as createReactIntl } from 'react-intl';
import { createIntl, IntlProvider, useIntl } from './intl-lite';

type Values = Record<string, string | number | boolean | null | undefined | Date>;

// Formats one message with both react-intl and intl-lite.
const formatBoth = (message: string, values?: Values, descriptor: { id?: string; defaultMessage?: string } = { id: 'm' }, locale = 'en'): [string, string] => {
  const messages: Record<string, string> = message === '' ? {} : { m: message };
  const real = createReactIntl({ locale, defaultLocale: 'en', messages, onError: () => undefined });
  const lite = createIntl(locale, messages, 'en');
  return [String(real.formatMessage(descriptor, values)), lite.formatMessage(descriptor, values)];
};

// The widgets' languages.
const LOCALES = ['en', 'es', 'fr', 'pt', 'de', 'it', 'pl', 'ko', 'ja', 'th', 'zh'];
const DATE = new Date(2026, 0, 5, 14, 30, 15);

// ICU messages customers could put in custom texts, each with the values to try.
const ICU_CASES: [string, string, Values[]][] = [
  ['plural', '{count, plural, one {# product found} other {# products found}}', [0, 1, 2, 3, 5, 12, 22, 25, 101, 1000, 1.5, -1].map((count) => ({ count }))],
  ['plural with =N', '{count, plural, =0 {No results} =1 {One result} other {# results}}', [0, 1, 2, 7].map((count) => ({ count }))],
  ['plural with all categories', '{n, plural, zero {z #} one {o #} two {t #} few {f #} many {m #} other {x #}}', [0, 1, 2, 3, 5, 11, 22, 25, 1e6, 0.5].map((n) => ({ n }))],
  ['plural with offset', '{n, plural, offset:1 =0 {nobody} =1 {only {name}} one {{name} and # more} other {{name} and # more}}', [0, 1, 2, 3, 10].map((n) => ({ n, name: 'Ana' }))],
  ['plural with a string number', '{n, plural, one {# item} other {# items}}', [{ n: '1' }, { n: '4' }]],
  ['selectordinal', '{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}', [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map((n) => ({ n }))],
  ['select', '{gender, select, male {He} female {She} other {They}} liked {product}', ['male', 'female', 'x', 'other'].map((gender) => ({ gender, product: 'Shoes' }))],
  ['select with a number', '{n, select, 1 {one} other {many}}', [{ n: 1 }, { n: 2 }]],
  ['nested select and plural', '{a, select, x {{n, plural, one {# item for {who}} other {# items for {who}}}} other {none}}', [1, 3].map((n) => ({ a: 'x', n, who: 'you' }))],
  ['# in a select inside a plural', '{n, plural, other {{a, select, x {# x} other {# y}}}}', [{ n: 3, a: 'x' }]],
  ['numbers', 'Price: {p, number} / {r, number, percent} / {i, number, integer}', [{ p: 1234567.891, r: 0.256, i: 42.7 }]],
  ['dates', 'On {d, date} / {d, date, short} / {d, date, medium} / {d, date, long} / {d, date, full}', [{ d: DATE }, { d: DATE.getTime() }]],
  ['times', 'At {d, time} / {d, time, short} / {d, time, medium}', [{ d: DATE }]],
  ['quoting', "It''s '{literal}' and {count, plural, other {'#' is # here, '{x}'}}", [{ count: 4 }]],
  ['# outside a plural', 'Item #{n} of {total, number}', [{ n: 3, total: 1200 }]],
  ['a simple argument next to a plural', 'Hi {name}, {n, plural, one {# new} other {# new}}', [{ name: 'Ann', n: 2 }, { name: null, n: 1 }]],
  // react-intl can't format these either, so both return the message as is.
  ['a missing plural value', '{n, plural, one {# item} other {# items}} for {who}', [{ n: 1 }, { who: 'you' }]],
  ['a plural without other', '{n, plural, one {# item}}', [{ n: 1 }]],
  ['a plural without options', '{n, plural}', [{ n: 1 }]],
  ['an unclosed plural', '{n, plural, one {# item} other {# items}', [{ n: 1 }]],
  ['an unknown type', '{n, spellout}', [{ n: 1 }]],
  ['unknown styles (the default format)', '{n, number, fancy} / {d, date, fancy} / {d, time, fancy}', [{ n: 1.5, d: DATE }]],
  ['a currency without a code', '{n, number, currency}', [{ n: 1 }]],
  ['non-numbers', '{n, plural, one {# a} other {# b}} / {n, number}', [{ n: 'abc' }]],
  ['a non-date', '{d, date}', [{ d: 'abc' }]],
];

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

    it.each(ICU_CASES)('for ICU %s, in every language', (_, message, valueSets) => {
      const mismatches: string[] = [];
      LOCALES.forEach((locale) => {
        valueSets.forEach((values) => {
          const [real, lite] = formatBoth(message, values, { id: 'm' }, locale);
          if (real !== lite) {
            mismatches.push(`${locale} ${JSON.stringify(values)}: react-intl ${JSON.stringify(real)} vs intl-lite ${JSON.stringify(lite)}`);
          }
        });
      });
      expect(mismatches).toEqual([]);
    });

    it.each<[string, string, Values]>([
      // Apostrophes quote `<` and `>` too.
      ['a quoted tag', "'<b>' {x}", { x: 1 }],
      ['a quoted <3', "I '<3' it {x}", { x: 1 }],
      ['an unclosed quote before >', "a '> b {x}", { x: 1 }],
      // Tags: self-closing ones stay as text, any other makes react-intl return the message as is.
      ['a self-closing tag', '<br/>{x}', { x: 1 }],
      ['a self-closing tag with a space', 'a<br />{x}', { x: 1 }],
      ['a self-closing tag with - . _ in its name', '<Br-1.x_y/>{x}', { x: 1 }],
      ['a self-closing tag with a bad name', '<b:c/>{x}', { x: 1 }],
      ['a tag', '<b>{x}</b>', { x: 1 }],
      ['an unclosed tag', 'Hi <br> {x}', { x: 1 }],
      ['a closing tag', 'Hi </b> {x}', { x: 1 }],
      ['a broken tag', 'a<b {x}', { x: 1 }],
      ['< not starting a tag', 'a <3 < b <> {x}<', { x: 1 }],
      ['a tag in a plural', '{n, plural, other {<b>#</b>}}', { n: 2 }],
      ['a self-closing tag in a plural', '{n, plural, other {<br/>#}}', { n: 2 }],
      // Argument names: no ICU syntax characters.
      ['an underscore name', '{a_b}', { a_b: 1 }],
      ['a digit name', '{0}', { 0: 'z' }],
      ['an accented name', '{é}·{a·b}', { é: 'e', a·b: 1 }],
      ['a dash name', '{a-b}', { 'a-b': 1 }],
      ['a dot name', '{a.b}', { 'a.b': 1 }],
      ['a dollar name', '{a$b}', { a$b: 1 }],
      ['a « name', '{a«b}', { 'a«b': 1 }],
      // Option keys and offsets.
      ['a repeated plural option', '{n, plural, =2 {two} =2 {dup} other {o}}', { n: 2 }],
      ['a repeated select option', '{a, select, q {Q} q {Q2} other {o}}', { a: 'q' }],
      ['a negative =N', '{n, plural, =-2 {m} other {o}}', { n: -2 }],
      ['a signed =N', '{n, plural, =+2 {m} other {o}}', { n: 2 }],
      ['a decimal =N', '{n, plural, =1.5 {m} other {o}}', { n: 1.5 }],
      ['a zero-padded =N', '{n, plural, =02 {m} other {o}}', { n: 2 }],
      ['a space after =', '{n, plural, = 2 {m} other {o}}', { n: 2 }],
      ['=N in a select', '{a, select, =1 {o1} other {o}}', { a: 1 }],
      ['a dash key', '{a, select, a-b {o1} other {o}}', { a: 'a-b' }],
      ['a number key in a plural', '{n, plural, 1 {a} other {o}}', { n: 1 }],
      ['keys differing in case', '{n, plural, one {a} One {b} other {o}}', { n: 1 }],
      ['no spaces', '{n,plural,one{x}other{y}}', { n: 2 }],
      ['a decimal offset', '{n, plural, offset:1.5 other {#}}', { n: 3 }],
      ['a negative offset', '{n, plural, offset:-1 other {#}}', { n: 2 }],
      ['a space after offset:', '{n, plural, offset: 1 other {#}}', { n: 2 }],
      ['an offset after an option', '{n, plural, other {a} offset:1}', { n: 1 }],
      ['two offsets', '{n, plural, offset:1 offset:2 other {#}}', { n: 5 }],
      ['an offset in a select', '{n, select, offset:1 other {#}}', { n: 5 }],
      ['an offset in a selectordinal', '{n, selectordinal, offset:1 other {#}}', { n: 5 }],
      // Types and styles.
      ['an unknown type with a style', '{n, spellout, x}', { n: 1 }],
      ['a capitalised type', '{n, Plural, other {#}}', { n: 1 }],
      ['an empty style', '{n, number, }', { n: 1 }],
      ['a style with spaces', '{n, number, percent }', { n: 2 }],
    ])('for %s', (_, message, values) => {
      const [real, lite] = formatBoth(message, values);
      expect(lite).toBe(real);
    });

    it.each<[string, string, Values | undefined, string]>([
      ['a defaultMessage without values', '', undefined, "It''s"],
      ['a defaultMessage with a missing value', '', undefined, "It''s {x}"],
      ['a defaultMessage with an ICU argument, formatted in defaultLocale', '', { n: 1000.5 }, '{n, number}'],
      ['a translation that can\'t be formatted, with a defaultMessage', '{n} {zz}', { n: 1 }, 'Def {n}'],
      ['a translation and a defaultMessage that can\'t be formatted', '{n} {zz}', { n: 1 }, 'Def {zz}'],
    ])('for %s', (_, message, values, defaultMessage) => {
      const [real, lite] = formatBoth(message, values, { id: 'm', defaultMessage }, 'de');
      expect(lite).toBe(real);
    });

    it('formats ICU messages as expected', () => {
      const format = (message: string, values: Values, locale = 'en'): string => createIntl(locale, { m: message }).formatMessage({ id: 'm' }, values);
      const products = '{count, plural, one {# product found} other {# products found}}';
      expect(format(products, { count: 1 })).toBe('1 product found');
      expect(format(products, { count: 5 })).toBe('5 products found');
      expect(format('{n, plural, one {# plik} few {# pliki} many {# plików} other {# pliku}}', { n: 5 }, 'pl')).toBe('5 plików');
      expect(format('{p, number}', { p: 1234.5 }, 'de')).toBe('1.234,5');
      expect(format(products, {})).toBe(products);
    });

    it('differs from react-intl only where documented', () => {
      const format = (message: string, values: Values): string => createIntl('en', { m: message }).formatMessage({ id: 'm' }, values);
      // Skeletons aren't supported: the message is returned unformatted (react-intl gives "€1.50").
      expect(format('{n, number, ::currency/EUR}', { n: 1.5 })).toBe('{n, number, ::currency/EUR}');
      // react-intl looks select keys up on a plain object, so "constructor" breaks it; intl-lite picks `other`.
      expect(format('{g, select, male {He} other {They}}', { g: 'constructor' })).toBe('They');
    });

    // Custom texts come from customer config. (An array is the one difference: react-intl reads it as a parsed message.)
    it.each([5, 0, true, null, {}])('for a custom text that is not a string (%p): defaultMessage, else the id, without crashing', (text) => {
      const messages = { m: text } as unknown as Record<string, string>;
      const real = createReactIntl({ locale: 'en', defaultLocale: 'en', messages, onError: () => undefined });
      const lite = createIntl('en', messages, 'en');
      [{ id: 'm' }, { id: 'm', defaultMessage: 'Default {x}' }].forEach((descriptor) => {
        [undefined, { x: 1 }].forEach((values) => {
          expect(lite.formatMessage(descriptor, values)).toBe(String(real.formatMessage(descriptor, values)));
        });
      });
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
