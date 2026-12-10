// eslint-disable-next-line import/no-extraneous-dependencies
import * as real from '@heroui/shared-utils';
import * as shim from './heroui-shared-utils';

const realFns = real as unknown as Record<string, (...args: any[]) => any>;
const shimFns = shim as unknown as Record<string, (...args: any[]) => any>;

describe('heroui-shared-utils shim', () => {
  // The shim re-implements this version's helpers; webpack.lite.js skips it for any other. See the TODO in the shim.
  it('is used with the @heroui/shared-utils version it was written for', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
    const { HEROUI_SHARED_UTILS_SHIM_VERSION } = require('../../../webpack.lite');
    // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require, import/no-extraneous-dependencies
    expect(require('@heroui/shared-utils/package.json').version).toBe(HEROUI_SHARED_UTILS_SHIM_VERSION);
  });

  it('exports everything @heroui/shared-utils exports', () => {
    expect(Object.keys(shim).sort()).toEqual(Object.keys(real).sort());
  });

  it('re-exports the other helpers unchanged', () => {
    expect(shim.clsx).toBe(real.clsx);
    expect(shim.dataAttr).toBe(real.dataAttr);
  });

  // Same inputs through the package's helpers and the shim's copies.
  const cases: [string, unknown[]][] = [
    ['capitalize', ['hELLO']], ['capitalize', ['']],
    ['extractProperty', ['a', 'd', { a: 1 }, { a: 0 }, undefined, { a: 2 }]], ['extractProperty', ['a', 'd', { b: 1 }]],
    ['removeEvents', [{ onClick: 1, id: 'x', onChange: 2 }]],
    ['objectToDeps', [{ a: [1, 2] }]], ['objectToDeps', [null]], ['objectToDeps', ['text']],
    ['uniqBy', [[{ id: 1 }, { id: 2 }, { id: 1 }], 'id']], ['uniqBy', [[1, 2, 3, 4], (n: number): number => n % 2]],
    ['omit', [{ a: 1, b: 2, c: 3 }, ['a', 'c']]],
    ['kebabCase', ['fooBarBaz']],
    ['mapKeys', [{ a: 1, b: 2 }, (v: number, k: string): string => `${k}${v}`]],
    ['get', [{ a: { b: [{ c: 5 }] } }, 'a.b[0].c']], ['get', [{ a: {} }, 'a.x.y', 'fallback']], ['get', [{ a: { b: 1 } }, ['a', 'b']]],
    ['intersectionBy', [[{ id: 1 }, { id: 2 }, { id: 3 }], [{ id: 2 }, { id: 3 }], [{ id: 3 }, { id: 2 }], 'id']],
    ['intersectionBy', [[1.2, 2.5, 3.1], [2.1, 3.9], Math.floor]],
    ['isReact19', []],
    ['getInertValue', [true]], ['getInertValue', [false]],
  ];

  it.each(cases)('%s gives the same result', (name, args) => {
    const clone = (): unknown[] => JSON.parse(JSON.stringify(args, (_, v) => (typeof v === 'function' ? undefined : v)))
      .map((arg: unknown, i: number) => (typeof args[i] === 'function' ? args[i] : arg));
    expect(shimFns[name](...clone())).toEqual(realFns[name](...clone()));
  });

  it('intersectionBy throws the same errors', () => {
    expect(() => shimFns['intersectionBy']([1])).toThrow('intersectionBy requires at least two arrays and an iteratee');
    expect(() => shimFns['intersectionBy']([1], [1], 5)).toThrow('Iteratee must be a function or a string key of the array elements');
  });

  it('callAllHandlers stops at a handler that prevents the default, callAll runs all', () => {
    const calls: string[] = [];
    shim.callAllHandlers<{ defaultPrevented?: boolean }>(() => calls.push('a'), (e) => { calls.push('b'); e.defaultPrevented = true; }, () => calls.push('c'))({});
    shim.callAll<number>((n) => calls.push(`x${n}`), undefined, (n) => calls.push(`y${n}`))(1);
    expect(calls).toEqual(['a', 'b', 'x1', 'y1']);
  });

  it('debounce calls once with the last arguments', () => {
    jest.useFakeTimers();
    const fn = jest.fn();
    const debounced = shim.debounce(fn, 100);
    debounced(1);
    debounced(2);
    jest.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(2);
    jest.useRealTimers();
  });

  it('getUniqueID keeps the prefix', () => {
    expect(shim.getUniqueID('tab')).toMatch(/^tab-\d+$/);
  });
});
