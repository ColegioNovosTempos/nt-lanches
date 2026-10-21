import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { SystemSettings } from '@/types';
import { authorizeAdmin, clearAdminSession, revokeAdminSession, validateAdminSession } from '@/lib/adminSession';

interface AdminContextType {
  isAdmin: boolean;
  login: (pin: string) => Promise<boolean>;
  logout: () => void;
  settings: SystemSettings;
  updateSettings: (newSettings: Partial<SystemSettings> & { adminPin?: string }) => Promise<void>;
  settingsLoading: boolean;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const { settings, updateSettings: updateSettingsDb, loading: settingsLoading } = useSettings();

  useEffect(() => {
    let active = true;
    const check = async () => {
      const valid = await validateAdminSession();
      if (active) setIsAdmin(valid);
    };
    void check();
    const interval = setInterval(check, 60000);
    return () => { active = false; clearInterval(interval); };
  }, []);

  const login = useCallback(async (pin: string): Promise<boolean> => {
    const valid = await authorizeAdmin(pin);
    setIsAdmin(valid);
    return valid;
  }, []);

  const logout = useCallback(() => {
    setIsAdmin(false);
    void revokeAdminSession().catch(clearAdminSession);
  }, []);

  const updateSettings = useCallback(async (newSettings: Partial<SystemSettings> & { adminPin?: string }) => {
    await updateSettingsDb(newSettings);
  }, [updateSettingsDb]);

  return (
    <AdminContext.Provider value={{ isAdmin, login, logout, settings, updateSettings, settingsLoading }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
}
