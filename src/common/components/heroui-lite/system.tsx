/**
 * A small stand-in for `@heroui/system`. The chatbot widgets are built with it instead of the real package (webpack
 * alias, see webpack.lite.js), together with `./input.tsx` for `@heroui/input`. That drops React Aria and framer-motion
 * from their bundles (~22 KB gzip with the input styles). Code keeps importing `@heroui/system`.
 *
 * `HeroUIProvider` renders the same `data-overlay-container` div as the real one and provides the context that HeroUI
 * components read (`Skeleton` reads `disableAnimation`). Not supported: `navigate` / `useHref` routing, `locale`
 * (React Aria i18n) and framer-motion settings. None of the HeroUI components these widgets use need them.
 */
// Installed with @heroui/system (its dependency), so it always matches the HeroUI version the other widgets use.
// eslint-disable-next-line import/no-extraneous-dependencies
import { extendVariants, forwardRef, isHeroUIEl, mapPropsVariants, mapPropsVariantsWithCommon, toIterator } from '@heroui/system-rsc';
import type { FC, ReactNode } from 'react';
import { createContext, useContext, useMemo } from 'react';

export interface ProviderContextProps {
  disableAnimation?: boolean;
  disableRipple?: boolean;
}

export const ProviderContext = createContext<ProviderContextProps | undefined>(undefined);

export const useProviderContext = (): ProviderContextProps | undefined => useContext(ProviderContext);

export const HeroUIProvider: FC<{ children?: ReactNode; disableAnimation?: boolean; disableRipple?: boolean }> = ({
  children,
  disableAnimation,
  disableRipple = false,
}) => {
  const context = useMemo(() => ({ disableAnimation, disableRipple }), [disableAnimation, disableRipple]);
  return (
    <ProviderContext.Provider value={context}>
      <div data-overlay-container='true'>{children}</div>
    </ProviderContext.Provider>
  );
};

export { extendVariants, forwardRef, isHeroUIEl, mapPropsVariants, mapPropsVariantsWithCommon, toIterator };
