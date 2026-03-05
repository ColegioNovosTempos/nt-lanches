import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SystemSettings, DEFAULT_SETTINGS } from '@/types';

function mapDbToSettings(row: any): SystemSettings {
  return {
    morningStart: row.morning_start,
    morningEnd: row.morning_end,
    afternoonStart: row.afternoon_start,
    afternoonEnd: row.afternoon_end,
    adminPin: row.admin_pin,
    blockAfterWithdrawal: row.block_after_withdrawal,
    maxWithdrawalsPerDay: row.max_withdrawals_per_day,
  };
}

export function useSettings() {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchSettings = useCallback(async () => {
    const { data, error } = await supabase
      .from('system_settings')
      .select('*')
      .limit(1)
      .single();
    
    if (error) {
      console.error('Error fetching settings:', error);
      setLoading(false);
      return;
    }
    if (data) {
      setSettings(mapDbToSettings(data));
      setSettingsId(data.id);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSettings = useCallback(async (newSettings: Partial<SystemSettings>) => {
    const merged = { ...settings, ...newSettings };
    setSettings(merged);

    if (!settingsId) return;

    const dbUpdates: any = {
      updated_at: new Date().toISOString(),
    };
    if (newSettings.morningStart !== undefined) dbUpdates.morning_start = newSettings.morningStart;
    if (newSettings.morningEnd !== undefined) dbUpdates.morning_end = newSettings.morningEnd;
    if (newSettings.afternoonStart !== undefined) dbUpdates.afternoon_start = newSettings.afternoonStart;
    if (newSettings.afternoonEnd !== undefined) dbUpdates.afternoon_end = newSettings.afternoonEnd;
    if (newSettings.adminPin !== undefined) dbUpdates.admin_pin = newSettings.adminPin;
    if (newSettings.blockAfterWithdrawal !== undefined) dbUpdates.block_after_withdrawal = newSettings.blockAfterWithdrawal;
    if (newSettings.maxWithdrawalsPerDay !== undefined) dbUpdates.max_withdrawals_per_day = newSettings.maxWithdrawalsPerDay;

    const { error } = await supabase.from('system_settings').update(dbUpdates).eq('id', settingsId);
    if (error) console.error('Error updating settings:', error);
  }, [settings, settingsId]);

  return { settings, loading, updateSettings };
}
