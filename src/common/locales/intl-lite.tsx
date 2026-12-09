/**
 * A small stand-in for the part of `react-intl` the widgets use: `IntlProvider` and `useIntl().formatMessage`.
 * The chatbot widgets are built with it instead of react-intl (webpack alias, see webpack.lite.js), which drops
 * react-intl's message parser and its dependencies and saves ~16 KB gzip per bundle. Widget code keeps importing `react-intl`.
 *
 * Output matches react-intl (intl-lite.spec.tsx compares them), including its edge cases:
 * - no values: the message is returned as is, except `'{x}'` -> `{x}` (react-intl's fast path);
 * - with values: ICU apostrophe quoting (`''` -> `'`, `'{x}'` / `'<b>'` -> literal text), `{name}` replaced by
 *   `String(value)` (`null` / `undefined` / `false` -> empty), and the raw message returned if a value is missing;
 * - ICU arguments, for customers' custom texts, formatted with the browser's Intl in the provider's locale:
 *   `{n, plural, ...}` (with `=N`, `#` and `offset:`), `{n, selectordinal, ...}`, `{x, select, ...}`,
 *   `{n, number}` / `{n, number, integer|percent}`, `{d, date|time}` / `{d, date|time, short|medium|long|full}`;
 * - tags: `<br/>` is kept as text; with any other tag (`<b>...</b>`) the message is returned as is, since widget code
 *   passes no rich-text values;
 * - missing, empty or non-string translation: `defaultMessage` (formatted in `defaultLocale`), else the id; a translation
 *   that can't be formatted: `defaultMessage`, else the translation as is.
 * Differences (the message is returned as is where react-intl would format it): number / date skeletons like
 * `{n, number, ::currency/EUR}`, and rich-text values (functions / React elements; react-intl returns arrays for them).
 */
import type { FC, ReactNode } from 'react';
import { createContext, useContext, useMemo } from 'react';

type MessageValue = string | number | boolean | null | undefined | Date;

export interface MessageDescriptor {
  id?: string;
  defaultMessage?: string;
  description?: string | object;
}

export interface IntlShape {
  locale: string;
  defaultLocale: string;
  messages: Record<string, string>;
  formatMessage: (descriptor: MessageDescriptor, values?: Record<string, MessageValue>) => string;
}

// Characters ICU allows in argument names and option keys: anything but white space and ICU's pattern syntax (ASCII
// punctuation except `_`, and some symbol ranges). So `{a_b}` and `{0}` are arguments, but `{a-b}` isn't.
const NAME = '[^\\s!-/:-@\\[-^`{-~\\u00A1-\\u00A7\\u00A9\\u00AB\\u00AC\\u00AE\\u00B0\\u00B1\\u00B6\\u00BB\\u00BF\\u00D7\\u00F7'
  + '\\u2010-\\u2027\\u2030-\\u203E\\u2041-\\u2053\\u2055-\\u205E\\u2190-\\u245F\\u2500-\\u2775\\u2794-\\u2BFF\\u2E00-\\u2E7F'
  + '\\u3001-\\u3003\\u3008-\\u3020\\u3030\\uFD3E\\uFD3F\\uFE45\\uFE46]+';
const SIMPLE_ARGUMENT = new RegExp(`^\\s*(${NAME})\\s*$`);
const NAME_TOKEN = new RegExp(`^\\s*(${NAME})\\s*`);
const PLURAL_KEY_TOKEN = new RegExp(`^(=[-+]?\\d+|${NAME})\\s*`);
const OFFSET_TOKEN = /^\s*([-+]?\d+)\s*/;
// `<b/>` (react-intl keeps it as text, as `<b/>`). Any other tag (`<b>...</b>`) makes react-intl return the message as is.
const TAG_NAME = '[a-zA-Z][-.\\w\\u00B7\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u203F\\u2040'
  + '\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD]*';
const SELF_CLOSING_TAG = new RegExp(`^<(${TAG_NAME})\\s*/>`);
const isTagStart = (message: string, i: number): boolean => message[i] === '<' && /[a-zA-Z/]/.test(message.charAt(i + 1));
// An apostrophe before one of these starts quoted text (and before `#` inside plural options).
const isQuotable = (ch: string): boolean => ch === '{' || ch === '}' || ch === '<' || ch === '>';

// Formats `message` with `values`; returns undefined when it can't (missing value, ICU argument, tag, bad syntax).
const formatWithValues = (message: string, values: Record<string, MessageValue>): string | undefined => {
  let out = '';
  let i = 0;
  while (i < message.length) {
    const ch = message[i];
    if (ch === "'") {
      const next = message.charAt(i + 1);
      if (next === "'") {
        out += "'";
        i += 2;
      } else if (isQuotable(next)) {
        // Quoted literal up to the next single apostrophe ('' inside stays one apostrophe).
        i += 1;
        while (i < message.length) {
          if (message[i] === "'") {
            if (message[i + 1] === "'") {
              out += "'";
              i += 2;
            } else {
              i += 1;
              break;
            }
          } else {
            out += message[i];
            i += 1;
          }
        }
      } else {
        out += ch;
        i += 1;
      }
    } else if (ch === '{') {
      const end = message.indexOf('}', i);
      const match = end < 0 ? null : SIMPLE_ARGUMENT.exec(message.slice(i + 1, end));
      if (!match || !(match[1] in values)) {
        return undefined;
      }
      const value = values[match[1]];
      out += typeof value === 'number' || value ? String(value) : '';
      i = end + 1;
    } else if (isTagStart(message, i)) {
      return undefined;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
};

/*
 * ICU arguments (plural / selectordinal / select / number / date / time), formatted with the browser's built-in Intl,
 * and tags. Only used when formatWithValues can't format a message, so simple messages never reach this code.
 * Like react-intl's parser, anything it would reject (e.g. `=1.5`, a repeated option, `offset:` after an option) throws,
 * so the message is returned as is.
 */

// A parsed message is a list of parts: text, an argument, or null for `#` (the plural value) inside plural options.
interface IcuArgument {
  name: string;
  type?: string;
  style?: string;
  options?: Map<string, IcuPart[]>;
  offset?: number;
}
type IcuPart = string | IcuArgument | null;

// The same presets as intl-messageformat's default formats.
const DATE_STYLES: Record<string, Intl.DateTimeFormatOptions> = {
  short: { month: 'numeric', day: 'numeric', year: '2-digit' },
  medium: { month: 'short', day: 'numeric', year: 'numeric' },
  long: { month: 'long', day: 'numeric', year: 'numeric' },
  full: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
};
const TIME_STYLES: Record<string, Intl.DateTimeFormatOptions> = {
  short: { hour: 'numeric', minute: 'numeric' },
  medium: { hour: 'numeric', minute: 'numeric', second: 'numeric' },
  long: { hour: 'numeric', minute: 'numeric', second: 'numeric', timeZoneName: 'short' },
  full: { hour: 'numeric', minute: 'numeric', second: 'numeric', timeZoneName: 'short' },
};
const NUMBER_STYLES: Record<string, Intl.NumberFormatOptions> = {
  integer: { maximumFractionDigits: 0 },
  percent: { style: 'percent' },
};

const icuError = (): Error => new SyntaxError('Unsupported message');

class IcuParser {
  private readonly msg: string;

  private i = 0;

  constructor(msg: string) {
    this.msg = msg;
  }

  parse(): IcuPart[] {
    const parts = this.text(false);
    if (this.i < this.msg.length) {
      throw icuError();
    }
    return parts;
  }

  private token(pattern: RegExp): string {
    const match = pattern.exec(this.msg.slice(this.i));
    if (!match) {
      throw icuError();
    }
    this.i += match[0].length;
    return match[1];
  }

  private eat(text: string): boolean {
    if (!this.msg.startsWith(text, this.i)) {
      return false;
    }
    this.i += text.length;
    return true;
  }

  private expect(text: string): void {
    if (!this.eat(text)) {
      throw icuError();
    }
  }

  private skipSpace(): void {
    while (/\s/.test(this.msg.charAt(this.i))) {
      this.i += 1;
    }
  }

  // Text up to an unquoted `}` (the end of a plural / select option) or the end of the message.
  private text(inPlural: boolean): IcuPart[] {
    const { msg } = this;
    const parts: IcuPart[] = [];
    let out = '';
    const flush = (): void => {
      if (out) {
        parts.push(out);
      }
      out = '';
    };
    while (this.i < msg.length) {
      const ch = msg[this.i];
      const next = msg.charAt(this.i + 1);
      if (ch === "'" && next === "'") {
        out += "'";
        this.i += 2;
      } else if (ch === "'" && (isQuotable(next) || (inPlural && next === '#'))) {
        this.i += 1;
        while (this.i < msg.length) {
          if (msg[this.i] === "'" && msg.charAt(this.i + 1) === "'") {
            out += "'";
            this.i += 2;
          } else if (msg[this.i] === "'") {
            this.i += 1;
            break;
          } else {
            out += msg[this.i];
            this.i += 1;
          }
        }
      } else if (ch === '{') {
        flush();
        this.i += 1;
        parts.push(this.argument());
      } else if (ch === '}') {
        break;
      } else if (ch === '#' && inPlural) {
        flush();
        this.i += 1;
        parts.push(null);
      } else if (isTagStart(msg, this.i)) {
        out += `<${this.token(SELF_CLOSING_TAG)}/>`;
      } else {
        out += ch;
        this.i += 1;
      }
    }
    flush();
    return parts;
  }

  private argument(): IcuArgument {
    const name = this.token(NAME_TOKEN);
    if (this.eat('}')) {
      return { name };
    }
    this.expect(',');
    const type = this.token(NAME_TOKEN);
    const isFormat = type === 'number' || type === 'date' || type === 'time';
    if (isFormat && this.eat('}')) {
      return { name, type };
    }
    this.expect(',');
    if (isFormat) {
      const style = this.token(/^\s*([^}]*?)\s*\}/);
      if (!style) {
        throw icuError();
      }
      return { name, type, style };
    }
    if (type !== 'plural' && type !== 'selectordinal' && type !== 'select') {
      throw icuError();
    }
    const options = new Map<string, IcuPart[]>();
    let offset = 0;
    this.skipSpace();
    if (type !== 'select' && this.eat('offset:')) {
      offset = Number(this.token(OFFSET_TOKEN));
    }
    for (;;) {
      this.skipSpace();
      if (this.eat('}')) {
        break;
      }
      const key = this.token(type === 'select' ? NAME_TOKEN : PLURAL_KEY_TOKEN);
      if (options.has(key)) {
        throw icuError();
      }
      this.expect('{');
      options.set(key, this.text(type !== 'select'));
      this.expect('}');
    }
    if (!options.has('other')) {
      throw icuError();
    }
    return { name, type, options, offset };
  }
}

// Parsed messages and Intl formatters are reused: creating them is the slow part. Both are keyed by values from the
// texts and the locale, so they stay small.
const parsedMessages = new Map<string, IcuPart[] | null>();
const formatters = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat | Intl.PluralRules>();

const parseIcu = (message: string): IcuPart[] | null => {
  let parts = parsedMessages.get(message);
  if (parts === undefined) {
    try {
      parts = new IcuParser(message).parse();
    } catch {
      parts = null;
    }
    parsedMessages.set(message, parts);
  }
  return parts;
};

const formatter = <T extends Intl.NumberFormat | Intl.DateTimeFormat | Intl.PluralRules>(key: string, create: () => T): T => {
  let cached = formatters.get(key);
  if (!cached) {
    cached = create();
    formatters.set(key, cached);
  }
  return cached as T;
};

// The options for `style` (no style: `fallback`). Like react-intl, an unknown style name gets the default format.
// Skeletons (`::currency/EUR`), which react-intl formats, and `currency` without a code, which it can't, throw.
const pickStyle = <T extends object>(styles: Record<string, T>, style: string | undefined, fallback?: T): T | undefined => {
  if (style === undefined) {
    return fallback;
  }
  if (style.startsWith('::') || style === 'currency') {
    throw icuError();
  }
  return Object.prototype.hasOwnProperty.call(styles, style) ? styles[style] : undefined;
};

const toText = (value: MessageValue): string => (typeof value === 'number' || value ? String(value) : '');

const formatIcuParts = (parts: IcuPart[], values: Record<string, MessageValue>, locale: string, pound = 0): string => parts.map((part): string => {
  if (typeof part === 'string') {
    return part;
  }
  if (!part) {
    return formatter(`n|${locale}`, () => new Intl.NumberFormat(locale)).format(pound);
  }
  if (!(part.name in values)) {
    throw icuError();
  }
  const value = values[part.name];
  const { type, style, options, offset = 0 } = part;
  const optionFor = (key: string): IcuPart[] => options?.get(key) ?? options?.get('other') ?? [];
  switch (type) {
    case undefined:
      return toText(value);
    case 'number': {
      const numberOptions = pickStyle(NUMBER_STYLES, style);
      return formatter(`n|${locale}|${style ?? ''}`, () => new Intl.NumberFormat(locale, numberOptions)).format(value as number);
    }
    case 'date':
    case 'time': {
      const dateOptions = type === 'date' ? pickStyle(DATE_STYLES, style) : pickStyle(TIME_STYLES, style, TIME_STYLES['medium']);
      return formatter(`${type}|${locale}|${style ?? ''}`, () => new Intl.DateTimeFormat(locale, dateOptions)).format(value as number | Date);
    }
    case 'select':
      return formatIcuParts(optionFor(String(value)), values, locale, pound);
    default: {
      // plural / selectordinal: an exact `=N` option first, else the language's plural category.
      const n = Number(value) - offset;
      const exact = options?.get(`=${String(value)}`);
      const rules = formatter(`${type}|${locale}`, () => new Intl.PluralRules(locale, { type: type === 'plural' ? 'cardinal' : 'ordinal' }));
      return formatIcuParts(exact ?? optionFor(rules.select(n)), values, locale, n);
    }
  }
}).join('');

// Formats `message` with `values` like react-intl; undefined when react-intl couldn't either.
const formatText = (message: string, values: Record<string, MessageValue>, locale: string): string | undefined => {
  const simple = formatWithValues(message, values);
  if (simple !== undefined) {
    return simple;
  }
  const parts = parseIcu(message);
  try {
    return parts ? formatIcuParts(parts, values, locale) : undefined;
  } catch {
    return undefined;
  }
};

export const createIntl = (locale: string, messages: Record<string, string> = {}, defaultLocale = 'en'): IntlShape => ({
  locale,
  defaultLocale,
  messages,
  formatMessage: ({ id = '', defaultMessage }, values): string => {
    // Custom texts come from the customer's config and may not be strings (e.g. `seeResults: 5`): treat those as missing
    // instead of crashing the widget.
    const message: unknown = messages[id];
    if (typeof message === 'string' && message) {
      if (!values) {
        return message.replace(/'\{(.*?)\}'/gi, '{$1}');
      }
      // Like react-intl: a translation that can't be formatted falls back to defaultMessage, else is returned as is.
      return formatText(message, values, locale) ?? (defaultMessage ? formatText(defaultMessage, values, defaultLocale) : undefined) ?? message;
    }
    // Like react-intl, defaultMessage is formatted (even without values) in defaultLocale, else returned as is.
    return defaultMessage ? formatText(defaultMessage, values ?? {}, defaultLocale) ?? defaultMessage : id;
  },
});

const IntlContext = createContext<IntlShape | null>(null);

interface IntlProviderProps {
  locale: string;
  defaultLocale?: string;
  messages?: Record<string, string>;
  children?: ReactNode;
  // Accepted for react-intl compatibility; this implementation reports no errors.
  onError?: (error: unknown) => void;
}

export const IntlProvider: FC<IntlProviderProps> = ({ locale, defaultLocale = 'en', messages, children }) => {
  const intl = useMemo(() => createIntl(locale, messages, defaultLocale), [locale, messages, defaultLocale]);
  return <IntlContext.Provider value={intl}>{children}</IntlContext.Provider>;
};

export const useIntl = (): IntlShape => {
  const intl = useContext(IntlContext);
  if (!intl) {
    throw new Error('[React Intl] Could not find required `intl` object. <IntlProvider> needs to exist in the component ancestry.');
  }
  return intl;
};
