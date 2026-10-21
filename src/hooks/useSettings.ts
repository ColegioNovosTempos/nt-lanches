import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SystemSettings, DEFAULT_SETTINGS } from '@/types';
import { adminSupabase, requireAdminSession } from '@/lib/adminSession';

function mapDbToSettings(row: any): SystemSettings {
  return {
    morningStart: row.morning_start,
    morningEnd: row.morning_end,
    afternoonStart: row.afternoon_start,
    afternoonEnd: row.afternoon_end,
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
      .select('id,morning_start,morning_end,afternoon_start,afternoon_end,block_after_withdrawal,max_withdrawals_per_day,updated_at')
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

  const updateSettings = useCallback(async (newSettings: Partial<SystemSettings> & { adminPin?: string }) => {
    await requireAdminSession();
    if (!settingsId) throw new Error('Aguarde o carregamento das configurações.');
    if (newSettings.adminPin !== undefined) {
      const { error } = await adminSupabase.rpc('admin_change_pin', { new_pin: newSettings.adminPin });
      if (error) throw new Error('Não foi possível alterar o PIN. Tente novamente.');
    }

    const dbUpdates: any = {
      updated_at: new Date().toISOString(),
    };
    if (newSettings.morningStart !== undefined) dbUpdates.morning_start = newSettings.morningStart;
    if (newSettings.morningEnd !== undefined) dbUpdates.morning_end = newSettings.morningEnd;
    if (newSettings.afternoonStart !== undefined) dbUpdates.afternoon_start = newSettings.afternoonStart;
    if (newSettings.afternoonEnd !== undefined) dbUpdates.afternoon_end = newSettings.afternoonEnd;
    if (newSettings.blockAfterWithdrawal !== undefined) dbUpdates.block_after_withdrawal = newSettings.blockAfterWithdrawal;
    if (newSettings.maxWithdrawalsPerDay !== undefined) dbUpdates.max_withdrawals_per_day = newSettings.maxWithdrawalsPerDay;

    const { data, error } = await adminSupabase.from('system_settings').update(dbUpdates).eq('id', settingsId)
      .select('id,morning_start,morning_end,afternoon_start,afternoon_end,block_after_withdrawal,max_withdrawals_per_day,updated_at').single();
    if (error || !data) throw new Error('Não foi possível salvar. Digite o PIN novamente e tente outra vez.');
    setSettings(mapDbToSettings(data));
  }, [settingsId]);

  return { settings, loading, updateSettings };
}
