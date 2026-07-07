import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Withdrawal, MealType, Period } from '@/types';
import { useUnit } from '@/contexts/UnitContext';

function mapDbToWithdrawal(row: any): Withdrawal {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    employeeRegistration: row.employee_registration,
    employeeDepartment: row.employees?.department || undefined,
    mealType: row.meal_type as MealType,
    period: row.period as Period,
    date: new Date(row.date),
    isManual: row.is_manual || false,
    unit: row.unit || 'Betim',
  };
}

export function useWithdrawals() {
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const { currentUnit } = useUnit();
  const isFetchingRef = useRef(false);
  const pendingRefetchRef = useRef(false);

  const fetchWithdrawals = useCallback(async () => {
    if (isFetchingRef.current) {
      pendingRefetchRef.current = true;
      return;
    }
    isFetchingRef.current = true;
    setLoading(true);

    try {
      do {
        pendingRefetchRef.current = false;
        const PAGE_SIZE = 1000;
        let allData: any[] = [];
        let from = 0;
        let hasMore = true;
        let failed = false;

        while (hasMore) {
          let query = supabase
            .from('withdrawals')
            .select('*, employees(department)')
            .order('date', { ascending: false })
            .order('id', { ascending: false })
            .range(from, from + PAGE_SIZE - 1);

          if (currentUnit) {
            query = query.eq('unit', currentUnit);
          }

          const { data, error } = await query;

          if (error) {
            console.error('Error fetching withdrawals (page', from, '):', error);
            failed = true;
            break;
          }

          allData = allData.concat(data || []);
          hasMore = (data?.length ?? 0) === PAGE_SIZE;
          from += PAGE_SIZE;
        }

        // Only commit state if the full fetch succeeded — never overwrite with partial data.
        if (!failed) {
          setWithdrawals(allData.map(mapDbToWithdrawal));
        }
      } while (pendingRefetchRef.current);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, [currentUnit]);

  useEffect(() => {
    fetchWithdrawals();

    const channel = supabase
      .channel('withdrawals-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'withdrawals' }, () => {
        fetchWithdrawals();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchWithdrawals]);

  const addWithdrawal = useCallback(async (w: Omit<Withdrawal, 'id'>) => {
    const unit = w.unit || currentUnit || 'Betim';
    const dateStr = w.date instanceof Date ? w.date.toISOString() : w.date;

    // Server-side check: already has withdrawal in this period/day?
    const dateOnly = (w.date instanceof Date ? w.date : new Date(w.date)).toISOString().slice(0, 10);
    const { data: existing } = await supabase
      .from('withdrawals')
      .select('id')
      .eq('employee_id', w.employeeId)
      .eq('unit', unit)
      .eq('period', w.period)
      .gte('date', `${dateOnly}T00:00:00`)
      .lt('date', `${dateOnly}T23:59:59`)
      .limit(1);

    if (existing && existing.length > 0) {
      console.log('[addWithdrawal] Duplicate blocked for', w.employeeName, w.period, dateOnly);
      return; // silently skip duplicate
    }

    const { error } = await supabase.from('withdrawals').insert({
      employee_id: w.employeeId,
      employee_name: w.employeeName,
      employee_registration: w.employeeRegistration,
      meal_type: w.mealType,
      period: w.period,
      date: dateStr,
      is_manual: w.isManual || false,
      unit,
    });
    if (error) {
      // If unique index violation, treat as duplicate — not an error
      if (error.code === '23505') {
        console.log('[addWithdrawal] Unique constraint blocked duplicate for', w.employeeName);
        return;
      }
      throw error;
    }
  }, [currentUnit]);

  const deleteWithdrawal = useCallback(async (id: string) => {
    const { error } = await supabase.from('withdrawals').delete().eq('id', id);
    if (error) throw error;
  }, []);

  const deleteAllWithdrawals = useCallback(async () => {
    let query = supabase.from('withdrawals').delete();
    if (currentUnit) {
      query = query.eq('unit', currentUnit);
    } else {
      query = query.neq('id', '00000000-0000-0000-0000-000000000000');
    }
    const { error } = await query;
    if (error) throw error;
  }, [currentUnit]);

  const deleteByEmployeeId = useCallback(async (employeeId: string) => {
    const { error } = await supabase.from('withdrawals').delete().eq('employee_id', employeeId);
    if (error) throw error;
  }, []);

  return { withdrawals, loading, addWithdrawal, deleteWithdrawal, deleteAllWithdrawals, deleteByEmployeeId, refetch: fetchWithdrawals };
}
