import {
  isPlainPrimaryClick, navigationWarnings, resolveNavigationMode, runOnNavigate,
} from './navigation';
import type { NavigateRequest } from '../wigmix-core';

const request = (): NavigateRequest => ({
  url: 'https://shop.test/p/1',
  source: 'product-card',
  event: new MouseEvent('click'),
});

describe('isPlainPrimaryClick', () => {
  it('is true for a plain left click', () => {
    expect(isPlainPrimaryClick({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false })).toBe(true);
  });

  it.each([
    ['middle button', { button: 1 }],
    ['meta key', { metaKey: true }],
    ['ctrl key', { ctrlKey: true }],
    ['shift key', { shiftKey: true }],
    ['alt key', { altKey: true }],
  ])('is false for %s', (_name, override) => {
    expect(isPlainPrimaryClick({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...override })).toBe(false);
  });
});

describe('runOnNavigate', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns true only when the handler returns exactly true, passing the request through', () => {
    const req = request();
    const handler = jest.fn().mockReturnValue(true);
    expect(runOnNavigate(handler, req)).toBe(true);
    expect(handler).toHaveBeenCalledWith(req);
  });

  it.each([[undefined], [false], [1], ['true']])('returns false when the handler returns %p', (value) => {
    expect(runOnNavigate(jest.fn().mockReturnValue(value), request())).toBe(false);
  });

  it.each([['mailto:a@b.test'], ['tel:+15551234'], ['javascript:void(0)']])('does not offer %s to the handler', (url) => {
    const handler = jest.fn().mockReturnValue(true);
    expect(runOnNavigate(handler, { ...request(), url })).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  it('offers a relative web URL to the handler', () => {
    const handler = jest.fn().mockReturnValue(true);
    expect(runOnNavigate(handler, { ...request(), url: '/p/1' })).toBe(true);
  });

  it('returns false when no handler is registered', () => {
    expect(runOnNavigate(undefined, request())).toBe(false);
  });

  it('returns false and logs once when the handler throws', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const handler = jest.fn(() => {
      throw new Error('boom');
    });
    expect(runOnNavigate(handler, request())).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe('resolveNavigationMode', () => {
  it('is reload when the panel is not docked, whatever is configured', () => {
    expect(resolveNavigationMode({ dockedNavigation: 'callback' }, false)).toBe('reload');
  });

  it.each([['reload'], ['callback'], ['newtab']] as const)('returns %s when docked and configured', (mode) => {
    expect(resolveNavigationMode({ dockedNavigation: mode }, true)).toBe(mode);
  });

  it('defaults to reload when unset or unknown', () => {
    expect(resolveNavigationMode(undefined, true)).toBe('reload');
    expect(resolveNavigationMode({}, true)).toBe('reload');
    expect(resolveNavigationMode({ dockedNavigation: 'nonsense' as never }, true)).toBe('reload');
  });
});

describe('navigationWarnings', () => {
  it('warns when callback mode has no onNavigate', () => {
    const warnings = navigationWarnings('callback', {});
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('onNavigate');
  });

  it('warns when callback or newtab is set but onProductClick is defined', () => {
    expect(navigationWarnings('callback', { onNavigate: () => true, onProductClick: () => {} }).join(' ')).toContain('onProductClick');
    expect(navigationWarnings('newtab', { onProductClick: () => {} }).join(' ')).toContain('onProductClick');
  });

  it('is silent for reload and for a fully configured callback mode', () => {
    expect(navigationWarnings('reload', { onProductClick: () => {} })).toEqual([]);
    expect(navigationWarnings('callback', { onNavigate: () => true })).toEqual([]);
    expect(navigationWarnings('newtab', {})).toEqual([]);
  });
});
