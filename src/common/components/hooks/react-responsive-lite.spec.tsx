import { act, render } from '@testing-library/react';
import type { FC } from 'react';
import * as realResponsive from 'react-responsive';
import * as liteResponsive from './react-responsive-lite';

// A controllable window.matchMedia: `setWidth` changes the viewport and notifies listeners whose result changed.
let viewportWidth = 1280;
const lists: { query: string; matches: boolean; listeners: Set<(event: { matches: boolean }) => void> }[] = [];
const evaluate = (query: string): boolean => query.split(' and ').every((part) => {
  const [, feature, value] = /\((min|max)-width: (\d+)px\)/.exec(part) || [];
  return feature === 'min' ? viewportWidth >= Number(value) : viewportWidth <= Number(value);
});
const setWidth = (width: number): void => {
  viewportWidth = width;
  lists.forEach((list) => {
    const matches = evaluate(list.query);
    if (matches !== list.matches) {
      // eslint-disable-next-line no-param-reassign
      list.matches = matches;
      list.listeners.forEach((listener) => listener({ matches }));
    }
  });
};

// react-responsive (matchmediaquery) keeps the `window.matchMedia` it saw when it loaded, i.e. the jest-setup mock, so
// change that mock's behaviour instead of replacing it.
const matchMediaMock = window.matchMedia as jest.Mock;
const originalImplementation = matchMediaMock.getMockImplementation();
beforeEach(() => {
  viewportWidth = 1280;
  lists.length = 0;
  matchMediaMock.mockClear();
  matchMediaMock.mockImplementation((query: string) => {
    const list = { query, matches: evaluate(query), listeners: new Set<(event: { matches: boolean }) => void>() };
    lists.push(list);
    return {
      get matches(): boolean { return list.matches; },
      media: query,
      addListener: (listener: (event: { matches: boolean }) => void): void => { list.listeners.add(listener); },
      removeListener: (listener: (event: { matches: boolean }) => void): void => { list.listeners.delete(listener); },
    } as unknown as MediaQueryList;
  });
});
afterAll(() => {
  matchMediaMock.mockImplementation(originalImplementation);
});

type Settings = { minWidth?: number; maxWidth?: number; query?: string };
const implementations: [string, (settings: Settings) => boolean][] = [
  ['react-responsive', realResponsive.useMediaQuery as (settings: Settings) => boolean],
  ['react-responsive-lite', liteResponsive.useMediaQuery],
];

describe.each(implementations)('%s', (_, useMediaQuery) => {
  const Probe: FC<{ settings: Settings }> = ({ settings }) => <span data-testid='probe'>{String(useMediaQuery(settings))}</span>;
  const value = (container: HTMLElement): string | null => container.textContent;

  it('builds the same media query string', () => {
    render(<Probe settings={{ minWidth: 768, maxWidth: 1023 }} />);
    render(<Probe settings={{ maxWidth: 767 }} />);
    render(<Probe settings={{ query: '(max-width: 500px)' }} />);
    const queries = matchMediaMock.mock.calls.map(([query]) => query);
    expect([...new Set(queries)]).toEqual(['(min-width: 768px) and (max-width: 1023px)', '(max-width: 767px)', '(max-width: 500px)']);
  });

  it('is right on the first render', () => {
    viewportWidth = 375;
    const { container } = render(<Probe settings={{ maxWidth: 767 }} />);
    expect(value(container)).toBe('true');
  });

  it('updates when the viewport crosses the breakpoint, both ways', () => {
    const { container } = render(<Probe settings={{ maxWidth: 767 }} />);
    expect(value(container)).toBe('false');
    act(() => setWidth(767));
    expect(value(container)).toBe('true');
    act(() => setWidth(768));
    expect(value(container)).toBe('false');
  });

  it('handles min and max width together (tablet range)', () => {
    const { container } = render(<Probe settings={{ minWidth: 768, maxWidth: 1023 }} />);
    expect(value(container)).toBe('false');
    act(() => setWidth(900));
    expect(value(container)).toBe('true');
    act(() => setWidth(600));
    expect(value(container)).toBe('false');
  });

  it('stops listening after unmount', () => {
    const { unmount } = render(<Probe settings={{ maxWidth: 767 }} />);
    unmount();
    // Every listener added for the component (react-responsive adds two per query) is removed again.
    expect(lists.every((list) => list.listeners.size === 0)).toBe(true);
  });

  it('uses a fixed width from Context (how the widget specs render a viewport)', () => {
    const { Context } = useMediaQuery === liteResponsive.useMediaQuery ? liteResponsive : realResponsive;
    const at = (width: number, settings: Settings): string | null => render(
      <Context.Provider value={{ width }}><Probe settings={settings} /></Context.Provider>,
    ).container.textContent;
    expect([at(375, { maxWidth: 767 }), at(767, { maxWidth: 767 }), at(768, { maxWidth: 767 })]).toEqual(['true', 'true', 'false']);
    expect([at(900, { minWidth: 768, maxWidth: 1023 }), at(1024, { minWidth: 768, maxWidth: 1023 })]).toEqual(['true', 'false']);
  });

  it('throws when there is no media query', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe settings={{}} />)).toThrow('Invalid or missing MediaQuery!');
    jest.restoreAllMocks();
  });
});
