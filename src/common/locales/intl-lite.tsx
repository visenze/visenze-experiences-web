/**
 * A small stand-in for the part of `react-intl` the widgets use: `IntlProvider` and `useIntl().formatMessage` with simple
 * `{name}` arguments. The chatbot widgets are built with it instead of react-intl (webpack alias, see webpack.lite.js),
 * which drops react-intl's ICU message parser and saves ~16 KB gzip per bundle. Widget code keeps importing `react-intl`.
 *
 * Output matches react-intl for everything the widgets' texts use, including its edge cases:
 * - no values: the message is returned as is, except `'{x}'` -> `{x}` (react-intl's fast path);
 * - with values: ICU apostrophe quoting (`''` -> `'`, `'{x}'` -> literal `{x}`), `{name}` replaced by `String(value)`
 *   (`null` / `undefined` / `false` -> empty), and the raw message returned if a value is missing;
 * - missing or empty translation: `defaultMessage`, else the id.
 * Not supported (react-intl would format them): plural / select / number / date arguments (the message is returned
 * unformatted instead) and rich-text tags like `<b>` (kept as plain text). None of the widgets' own texts use them.
 */
import type { FC, ReactNode } from 'react';
import { createContext, useContext, useMemo } from 'react';

type MessageValue = string | number | boolean | null | undefined;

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

const SIMPLE_ARGUMENT = /^\s*([^\s{}',#]+)\s*$/;

// Formats `message` with `values`; returns undefined when it can't (missing value, unsupported argument, bad syntax).
const formatWithValues = (message: string, values: Record<string, MessageValue>): string | undefined => {
  let out = '';
  let i = 0;
  while (i < message.length) {
    const ch = message[i];
    if (ch === "'") {
      const next = message[i + 1];
      if (next === "'") {
        out += "'";
        i += 2;
      } else if (next === '{' || next === '}') {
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
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
};

export const formatMessageText = (message: string, values?: Record<string, MessageValue>): string => {
  if (!values) {
    return message.replace(/'\{(.*?)\}'/gi, '{$1}');
  }
  return formatWithValues(message, values) ?? message;
};

export const createIntl = (locale: string, messages: Record<string, string> = {}, defaultLocale = 'en'): IntlShape => ({
  locale,
  defaultLocale,
  messages,
  formatMessage: ({ id = '', defaultMessage }, values): string => {
    const message = messages[id];
    if (message) {
      return formatMessageText(message, values);
    }
    return defaultMessage ? formatMessageText(defaultMessage, values) : id;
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
