import { createContext, type FC, type ReactNode, useContext } from 'react';
import type { DockedNavigationMode } from '../../wigmix-core';

// The navigation mode in effect for the docked assistant. Outside a provider (every other widget, and the assistant's own
// modal) it is 'reload', i.e. links behave exactly as they always did.
const DockedNavigationContext = createContext<DockedNavigationMode>('reload');

export const DockedNavigationProvider: FC<{ mode: DockedNavigationMode; children: ReactNode }> = ({ mode, children }) => (
  <DockedNavigationContext.Provider value={mode}>{children}</DockedNavigationContext.Provider>
);

export const useDockedNavigationMode = (): DockedNavigationMode => useContext(DockedNavigationContext);
