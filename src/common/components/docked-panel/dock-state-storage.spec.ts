import { buildDockStateKey, type DockState, loadDockState, saveDockState } from './dock-state-storage';

const state: DockState = { open: true, side: 'right', width: 380, layout: 'pushed', selector: '#page' };

describe('dock state storage', () => {
  afterEach(() => {
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  it('builds a per-placement key', () => {
    expect(buildDockStateKey('1234')).toBe('visenze_docked_state_1234');
    expect(buildDockStateKey(99)).toBe('visenze_docked_state_99');
  });

  it('round-trips a saved state', () => {
    saveDockState('k', state);
    expect(loadDockState('k')).toEqual(state);
  });

  it('returns undefined when nothing is stored or the value is malformed or the wrong shape', () => {
    expect(loadDockState('missing')).toBeUndefined();
    sessionStorage.setItem('k', '{not json');
    expect(loadDockState('k')).toBeUndefined();
    sessionStorage.setItem('k', JSON.stringify({ open: 'yes', side: 'up', width: 'wide' }));
    expect(loadDockState('k')).toBeUndefined();
  });

  it('does not throw when storage throws on read or write', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(loadDockState('k')).toBeUndefined();
    expect(() => saveDockState('k', state)).not.toThrow();
  });
});
