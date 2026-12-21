/**
 * Build-only shim (wired in webpack.lite.js) for HeroUI's own imports of `@heroui/shared-utils`.
 *
 * In @heroui/shared-utils 2.1.3, the file holding the small helpers below also contains a complete copy of React (bundled
 * into the package only so `isReact19()` can read `React.version`). Webpack can't drop it once any helper from that file
 * is used, and `@heroui/theme` uses `objectToDeps`, so every bundle carried an unused copy of React (~2.6 KB gzip after minification).
 * This shim re-exports the rest of the package unchanged and re-implements those helpers (same code, see the package's
 * `src/functions.ts`), reading the version from the `react` the widget is built with. With none of that file's exports
 * used, webpack leaves it out (the package is `sideEffects: false`).
 *
 * TODO: Written for @heroui/shared-utils 2.1.3. When @heroui/* is upgraded, check whether the package still bundles React
 * (search its dist for `react.production`); if not, remove this file and its rule in webpack.lite.js. With any other
 * version, webpack.lite.js skips the rule (with a build warning) and heroui-shared-utils.spec.ts fails, so the upgrade
 * can't go unnoticed; if the shim is still needed, re-check its helpers and update HEROUI_SHARED_UTILS_SHIM_VERSION.
 */
import { version } from 'react';

// The shim is only aliased for HeroUI's own files, so this is the real package.
// eslint-disable-next-line import/no-extraneous-dependencies
export * from '@heroui/shared-utils';

type AnyFunction = (...args: any[]) => void;
type Iteratee<T> = ((item: T) => unknown) | string;

export const capitalize = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '');

export function callAllHandlers<E extends { defaultPrevented?: boolean }>(...fns: (((event: E) => void) | undefined)[]): (event: E) => void {
  return function func(event: E): void {
    fns.some((fn) => {
      fn?.(event);
      return event?.defaultPrevented;
    });
  };
}

export function callAll<A>(...fns: (((arg: A) => void) | undefined)[]): (arg: A) => void {
  return function mergedFn(arg: A): void {
    fns.forEach((fn) => fn?.(arg));
  };
}

export function extractProperty<K extends string, D>(key: K, defaultValue: D, ...objs: (Record<string, any> | undefined)[]): any {
  let result: any = defaultValue;
  objs.forEach((obj) => {
    if (obj && key in obj && !!obj[key]) {
      result = obj[key];
    }
  });
  return result;
}

export const getUniqueID = (prefix: string): string => `${prefix}-${Math.floor(Math.random() * 1e6)}`;

export function removeEvents<T extends Record<string, any>>(input: T): T {
  Object.keys(input).forEach((key) => {
    if (key.startsWith('on')) {
      Reflect.deleteProperty(input, key);
    }
  });
  return input;
}

export function objectToDeps(obj: unknown): string {
  if (!obj || typeof obj !== 'object') {
    return '';
  }
  try {
    return JSON.stringify(obj);
  } catch {
    return '';
  }
}

export function debounce<F extends AnyFunction>(func: F, waitMilliseconds = 0): (this: unknown, ...args: Parameters<F>) => void {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  return function debounced(this: unknown, ...args: Parameters<F>): void {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => {
      timeout = undefined;
      func.apply(this, args);
    }, waitMilliseconds);
  };
}

export function uniqBy<T>(arr: T[], iteratee: Iteratee<T>): T[] {
  // Kept identical to HeroUI's: its string-key branch reassigns `iteratee` to the new function, which then reads
  // `item[thatFunction]` (undefined for every item), so only the first item is kept.
  const getValue = typeof iteratee === 'string' ? (): unknown => undefined : iteratee;
  return arr.filter((x, i, self) => i === self.findIndex((y) => getValue(x) === getValue(y)));
}

export const omit = <T extends object, K extends keyof T>(obj: T, keys: K[]): Omit<T, K> => {
  const res = { ...obj };
  keys.forEach((key) => {
    Reflect.deleteProperty(res, key);
  });
  return res;
};

export const kebabCase = (s: string): string => s.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

export const mapKeys = (obj: Record<string, unknown>, iteratee: (value: unknown, key: string) => string): Record<string, unknown> => Object.fromEntries(
  Object.entries(obj).map(([key, value]) => [iteratee(value, key), value]),
);

export const get = (object: unknown, path: string | (string | number)[], defaultValue?: unknown): any => {
  const keys = Array.isArray(path) ? path : path.replace(/\[(\d+)\]/g, '.$1').split('.');
  let res: any = object;
  // eslint-disable-next-line no-restricted-syntax
  for (const key of keys) {
    res = res?.[key];
    if (res === undefined) {
      return defaultValue;
    }
  }
  return res;
};

export const intersectionBy = <T>(...args: [...T[][], Iteratee<T>]): T[] => {
  if (args.length < 2) {
    throw new Error('intersectionBy requires at least two arrays and an iteratee');
  }
  const iteratee = args[args.length - 1] as Iteratee<T>;
  const arrays = args.slice(0, -1) as T[][];
  if (arrays.length === 0) {
    return [];
  }
  const getIterateeValue = (item: T): unknown => {
    if (typeof iteratee === 'function') {
      return iteratee(item);
    }
    if (typeof iteratee === 'string') {
      return (item as any)[iteratee];
    }
    throw new Error('Iteratee must be a function or a string key of the array elements');
  };
  const [first, ...rest] = arrays;
  const transformedFirst = first.map((item) => getIterateeValue(item));
  const transformedSets = rest.map((array) => new Set(array.map((item) => getIterateeValue(item))));
  const res: T[] = [];
  const seen = new Set<unknown>();
  first.forEach((item, i) => {
    const transformed = transformedFirst[i];
    if (!seen.has(transformed) && transformedSets.every((set) => set.has(transformed))) {
      res.push(item);
      seen.add(transformed);
    }
  });
  return res;
};

export const isReact19 = (): boolean => version.split('.')[0] === '19';

export const getInertValue = (v: boolean): boolean | '' | undefined => {
  if (isReact19()) {
    return v;
  }
  return v ? '' : undefined;
};
