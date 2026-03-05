import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { SystemSettings, DEFAULT_SETTINGS } from '@/types';

interface AdminContextType {
  isAdmin: boolean;
  login: (pin: string) => boolean;
  logout: () => void;
  settings: SystemSettings;
  updateSettings: (newSettings: Partial<SystemSettings>) => void;
  settingsLoading: boolean;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

const ADMIN_TIMEOUT = 30 * 60 * 1000; // 30 minutes

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [lastActivity, setLastActivity] = useState<number | null>(null);
  const { settings, updateSettings: updateSettingsDb, loading: settingsLoading } = useSettings();

  // Check session on mount
  useEffect(() => {
    const storedSession = sessionStorage.getItem('admin-session');
    const storedActivity = sessionStorage.getItem('admin-last-activity');
    
    if (storedSession === 'true' && storedActivity) {
      const activityTime = parseInt(storedActivity, 10);
      if (Date.now() - activityTime < ADMIN_TIMEOUT) {
        setIsAdmin(true);
        setLastActivity(activityTime);
      } else {
        sessionStorage.removeItem('admin-session');
        sessionStorage.removeItem('admin-last-activity');
      }
    }
  }, []);

  // Update activity on admin actions
  const updateActivity = useCallback(() => {
    const now = Date.now();
    setLastActivity(now);
    sessionStorage.setItem('admin-last-activity', now.toString());
  }, []);

  // Check timeout periodically
  useEffect(() => {
    if (!isAdmin || !lastActivity) return;

    const interval = setInterval(() => {
      if (Date.now() - lastActivity > ADMIN_TIMEOUT) {
        setIsAdmin(false);
        sessionStorage.removeItem('admin-session');
        sessionStorage.removeItem('admin-last-activity');
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [isAdmin, lastActivity]);

  const login = useCallback((pin: string): boolean => {
    if (pin === settings.adminPin) {
      setIsAdmin(true);
      sessionStorage.setItem('admin-session', 'true');
      updateActivity();
      return true;
    }
    return false;
  }, [settings.adminPin, updateActivity]);

  const logout = useCallback(() => {
    setIsAdmin(false);
    sessionStorage.removeItem('admin-session');
    sessionStorage.removeItem('admin-last-activity');
  }, []);

  const updateSettings = useCallback((newSettings: Partial<SystemSettings>) => {
    updateSettingsDb(newSettings);
    updateActivity();
  }, [updateSettingsDb, updateActivity]);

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
