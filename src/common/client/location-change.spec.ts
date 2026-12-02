import { onLocationChange } from './location-change';

describe('onLocationChange', () => {
  const originalPush = window.history.pushState;
  const originalReplace = window.history.replaceState;

  afterEach(() => {
    window.history.pushState = originalPush;
    window.history.replaceState = originalReplace;
  });

  it('fires for pushState, replaceState, popstate and hashchange', () => {
    const callback = jest.fn();
    const off = onLocationChange(callback);
    window.history.pushState({}, '', '/a');
    window.history.replaceState({}, '', '/b');
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(callback).toHaveBeenCalledTimes(4);
    off();
  });

  it('stops firing after unsubscribe and puts the original history methods back', () => {
    const callback = jest.fn();
    onLocationChange(callback)();
    window.history.pushState({}, '', '/c');
    expect(callback).not.toHaveBeenCalled();
    expect(window.history.pushState).toBe(originalPush);
    expect(window.history.replaceState).toBe(originalReplace);
  });

  it('shares one wrap between subscribers and restores only after the last one leaves', () => {
    const first = jest.fn();
    const second = jest.fn();
    const offFirst = onLocationChange(first);
    const wrapped = window.history.pushState;
    const offSecond = onLocationChange(second);
    expect(window.history.pushState).toBe(wrapped);

    offFirst();
    expect(window.history.pushState).toBe(wrapped);
    window.history.pushState({}, '', '/d');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);

    offSecond();
    expect(window.history.pushState).toBe(originalPush);
  });

  it('still performs the navigation and does not break when a callback throws', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const off = onLocationChange(() => {
      throw new Error('boom');
    });
    expect(() => window.history.pushState({}, '', '/e')).not.toThrow();
    expect(window.location.pathname).toBe('/e');
    off();
    error.mockRestore();
  });

  // Keep last: it leaves a wrapper behind on purpose.
  it('reuses its own wrapper, instead of wrapping again, when a host wrapped history after it', () => {
    const callback = jest.fn();
    const off = onLocationChange(callback);
    const ours = window.history.pushState;
    const hostWrapper = jest.fn(function hostPush(this: History, ...args: Parameters<History['pushState']>): void {
      ours.apply(this, args);
    });
    window.history.pushState = hostWrapper as unknown as History['pushState'];
    off();
    // The host's wrapper is not ours to remove, so nothing is restored over it.
    expect(window.history.pushState).toBe(hostWrapper);

    const offAgain = onLocationChange(callback);
    expect(window.history.pushState).toBe(hostWrapper);
    window.history.pushState({}, '', '/f');
    expect(callback).toHaveBeenCalledTimes(1);
    offAgain();
  });

  // Keep after the test above: it relies on the wrapper that one left behind.
  it('wraps history again when the host took its wrapper out, and ours with it, by restoring the function we wrapped', () => {
    const callback = jest.fn();
    // The state the previous test leaves: our wrapper under a host's wrapper.
    const nativeOnce = window.history.pushState;
    const off = onLocationChange(callback);
    const ours = window.history.pushState;
    const hostWrapper = function hostPush(this: History, ...args: Parameters<History['pushState']>): void {
      ours.apply(this, args);
    };
    window.history.pushState = hostWrapper as unknown as History['pushState'];
    off();
    expect(window.history.pushState).toBe(hostWrapper);
    // The host removes its wrapper by putting back what it wrapped around... which is ours here, so also drop ours.
    window.history.pushState = nativeOnce;

    const offAgain = onLocationChange(callback);
    window.history.pushState({}, '', '/g');
    expect(callback).toHaveBeenCalledTimes(1);
    offAgain();
  });
});
