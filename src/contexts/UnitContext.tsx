import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export type UnitName = 'Betim' | 'Contagem';

interface UnitContextType {
  currentUnit: UnitName | null;
  setCurrentUnit: (unit: UnitName) => void;
  clearUnit: () => void;
}

const UnitContext = createContext<UnitContextType | undefined>(undefined);

export function UnitProvider({ children }: { children: ReactNode }) {
  const [currentUnit, setCurrentUnitState] = useState<UnitName | null>(() => {
    try {
      const saved = localStorage.getItem('selected-unit');
      if (saved === 'Betim' || saved === 'Contagem') return saved;
      return null;
    } catch {
      return null;
    }
  });

  const setCurrentUnit = useCallback((unit: UnitName) => {
    setCurrentUnitState(unit);
    localStorage.setItem('selected-unit', unit);
  }, []);

  const clearUnit = useCallback(() => {
    setCurrentUnitState(null);
    localStorage.removeItem('selected-unit');
  }, []);

  return (
    <UnitContext.Provider value={{ currentUnit, setCurrentUnit, clearUnit }}>
      {children}
    </UnitContext.Provider>
  );
}

export function useUnit() {
  const ctx = useContext(UnitContext);
  if (!ctx) throw new Error('useUnit must be used within UnitProvider');
  return ctx;
}
