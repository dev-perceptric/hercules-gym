'use client';

import { createContext, useContext, type ReactNode } from 'react';

// Outside the provider nothing is hidden.
const AdvancedContext = createContext(true);

export function AdvancedProvider({ value, children }: { value: boolean; children: ReactNode }) {
  return <AdvancedContext.Provider value={value}>{children}</AdvancedContext.Provider>;
}

export function useAdvanced(): boolean {
  return useContext(AdvancedContext);
}

export function AdvancedOnly({ children }: { children: ReactNode }) {
  return useAdvanced() ? children : null;
}
