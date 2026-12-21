/**
 * A small stand-in for the part of `react-responsive` that `use-breakpoint.ts` uses: `useMediaQuery(settings)` with
 * `minWidth` / `maxWidth` (numbers are px), or a ready-made `query` string. The chatbot widgets are built with it instead
 * of react-responsive (webpack alias, see webpack.lite.js), which drops react-responsive, matchmediaquery,
 * css-mediaquery, hyphenate-style-name and shallow-equal (~1.7 KB gzip). use-breakpoint.ts keeps importing
 * `react-responsive`.
 *
 * Same behaviour as react-responsive 10 for those settings: the same media query string, the right value on the first
 * render, updates when the viewport crosses the breakpoint, and the same error when there is nothing to match.
 * `Context` works like react-responsive's for a fixed `width` (the widget specs use it to render a given viewport).
 * Not supported: other media features (`orientation`, `minResolution`, ...), the `device` / `onChange` arguments, other
 * `Context` values and the `<MediaQuery>` component. The widget config only allows `minWidth` / `maxWidth` (`ViewportWidth` in wigmix-core.ts).
 */
import { createContext, useContext, useEffect, useState } from 'react';

export interface MediaQuerySettings {
  query?: string;
  minWidth?: number | string;
  maxWidth?: number | string;
}

// A fixed viewport (react-responsive's `Context` / `device`): matched without `matchMedia`.
export const Context = createContext<{ width?: number } | undefined>(undefined);

const toPx = (value: number | string): number => (typeof value === 'number' ? value : parseFloat(value));
const matchesWidth = ({ minWidth, maxWidth }: MediaQuerySettings, width: number): boolean => (minWidth == null || width >= toPx(minWidth))
  && (maxWidth == null || width <= toPx(maxWidth));

const toValue = (value: number | string): string => (typeof value === 'number' ? `${value}px` : value);

// Like react-responsive's `toQuery` (min-width before max-width, joined with "and").
export const toQuery = ({ minWidth, maxWidth }: MediaQuerySettings): string => [
  minWidth != null ? `(min-width: ${toValue(minWidth)})` : '',
  maxWidth != null ? `(max-width: ${toValue(maxWidth)})` : '',
].filter(Boolean).join(' and ');

// `matchMedia` can be missing (no window) or return null (Firefox in a hidden iframe): then nothing matches.
const getMediaQueryList = (query: string): MediaQueryList | null => (
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null
);

export const useMediaQuery = (settings: MediaQuerySettings): boolean => {
  const query = settings.query || toQuery(settings);
  if (!query) {
    throw new Error('Invalid or missing MediaQuery!');
  }
  const fixedWidth = useContext(Context)?.width;
  const [matches, setMatches] = useState(() => !!getMediaQueryList(query)?.matches);

  useEffect(() => {
    if (fixedWidth != null) {
      return undefined;
    }
    const mediaQueryList = getMediaQueryList(query);
    if (!mediaQueryList) {
      setMatches(false);
      return undefined;
    }
    const update = (): void => setMatches(mediaQueryList.matches);
    update();
    // `addListener`, like react-responsive: Safari before 14 has no `addEventListener` on MediaQueryList.
    mediaQueryList.addListener(update);
    return (): void => mediaQueryList.removeListener(update);
  }, [query, fixedWidth]);

  if (fixedWidth != null) {
    return !settings.query && matchesWidth(settings, fixedWidth);
  }
  return matches;
};
