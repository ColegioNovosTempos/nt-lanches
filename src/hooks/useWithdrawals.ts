import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Withdrawal, MealType, Period } from '@/types';
import { useUnit } from '@/contexts/UnitContext';
import { adminSupabase, requireAdminSession } from '@/lib/adminSession';

function mapDbToWithdrawal(row: any): Withdrawal {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    employeeRegistration: row.employee_registration,
    employeeDepartment: row.department || undefined,
    mealType: row.meal_type as MealType,
    period: row.period as Period,
    date: new Date(row.date),
    isManual: row.is_manual || false,
    isFacial: row.is_facial === true,
    unit: row.unit || 'Betim',
  };
}

async function attachDepartments(rows: any[]): Promise<any[]> {
  const ids = Array.from(new Set(rows.map(r => r.employee_id).filter(Boolean)));
  if (ids.length === 0) return rows;
  const map = new Map<string, string>();
  try {
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await supabase.from('employees').select('id, department').in('id', ids.slice(i, i + 200));
      (data || []).forEach((e: any) => map.set(e.id, e.department));
    }
  } catch { /* department is optional */ }
  return rows.map(r => ({ ...r, department: map.get(r.employee_id) }));
}

export function useWithdrawals() {
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const { currentUnit } = useUnit();
  const currentUnitRef = useRef(currentUnit);
  currentUnitRef.current = currentUnit;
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
        const requestedUnit = currentUnitRef.current;
        if (!requestedUnit) {
          setWithdrawals([]);
          break;
        }
        const PAGE_SIZE = 1000;
        let allData: any[] = [];
        let from = 0;
        let hasMore = true;
        let failed = false;

        while (hasMore) {
          let query = supabase
            .from('withdrawals')
            .select('*')
            .order('date', { ascending: false })
            .order('id', { ascending: false })
            .range(from, from + PAGE_SIZE - 1);

          query = query.eq('unit', requestedUnit);

          const { data, error } = await query;

          if (requestedUnit !== currentUnitRef.current) {
            pendingRefetchRef.current = true;
            failed = true;
            break;
          }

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
          const withDept = await attachDepartments(allData);
          if (requestedUnit !== currentUnitRef.current) { pendingRefetchRef.current = true; continue; }
          setWithdrawals(withDept.map(mapDbToWithdrawal));
        }
      } while (pendingRefetchRef.current);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWithdrawals();

    const channel = supabase
      .channel(`withdrawals-changes-${currentUnit ?? 'none'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'withdrawals', filter: `unit=eq.${currentUnit}` }, () => {
        fetchWithdrawals();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchWithdrawals, currentUnit]);

  const addWithdrawal = useCallback(async (w: Omit<Withdrawal, 'id'>): Promise<'created' | 'duplicate'> => {
    const unit = w.unit || currentUnit || 'Betim';
    const dateStr = w.date instanceof Date ? w.date.toISOString() : w.date;

    // Server-side check: already has withdrawal in this period/day?
    const withdrawalDate = w.date instanceof Date ? w.date : new Date(w.date);
    const localDayStart = new Date(withdrawalDate);
    localDayStart.setHours(0, 0, 0, 0);
    const localDayEnd = new Date(localDayStart);
    localDayEnd.setDate(localDayEnd.getDate() + 1);
    const { data: existing } = await supabase
      .from('withdrawals')
      .select('id')
      .eq('employee_id', w.employeeId)
      .eq('unit', unit)
      .eq('period', w.period)
      .gte('date', localDayStart.toISOString())
      .lt('date', localDayEnd.toISOString())
      .limit(1);

    if (existing && existing.length > 0) {
      await fetchWithdrawals();
      return 'duplicate';
    }

    const { error } = await supabase.from('withdrawals').insert({
      employee_id: w.employeeId,
      employee_name: w.employeeName,
      employee_registration: w.employeeRegistration,
      meal_type: w.mealType,
      period: w.period,
      date: dateStr,
      is_manual: w.isManual || false,
      ...(w.isFacial ? { is_facial: true } : {}),
      unit,
    });
    if (error) {
      // If unique index violation, treat as duplicate — not an error
      if (error.code === '23505') {
        await fetchWithdrawals();
        return 'duplicate';
      }
      throw error;
    }
    await fetchWithdrawals();
    return 'created';
  }, [currentUnit, fetchWithdrawals]);

  const getTodayWithdrawals = useCallback(async (employeeId: string, unit: string): Promise<Withdrawal[]> => {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const { data, error } = await supabase
      .from('withdrawals')
      .select('*')
      .eq('employee_id', employeeId)
      .eq('unit', unit)
      .gte('date', dayStart.toISOString())
      .lt('date', dayEnd.toISOString())
      .order('date', { ascending: false });

    if (error) throw error;
    return (data || []).map(mapDbToWithdrawal);
  }, []);

  const deleteWithdrawal = useCallback(async (id: string) => {
    await requireAdminSession();
    if (!currentUnit) throw new Error('Selecione uma unidade.');
    const { data, error } = await adminSupabase.from('withdrawals').delete().eq('id', id).eq('unit', currentUnit).select('id').single();
    if (error || !data) throw error || new Error('Não foi possível excluir esta retirada.');
  }, [currentUnit]);

  const deleteAllWithdrawals = useCallback(async () => {
    await requireAdminSession();
    let query = adminSupabase.from('withdrawals').delete();
    if (currentUnit) {
      query = query.eq('unit', currentUnit);
    } else {
      query = query.neq('id', '00000000-0000-0000-0000-000000000000');
    }
    const { error } = await query;
    if (error) throw error;
  }, [currentUnit]);

  const deleteByEmployeeId = useCallback(async (employeeId: string) => {
    await requireAdminSession();
    const { error } = await adminSupabase.from('withdrawals').delete().eq('employee_id', employeeId);
    if (error) throw error;
  }, []);

  const fetchWithdrawalsForExport = useCallback(async (filters: {
    dateFrom?: Date;
    dateTo?: Date;
    mealType?: MealType | 'all';
    period?: Period | 'all';
    isManual?: boolean | 'all';
    isFacial?: boolean;
    department?: string | 'all';
    search?: string;
  }): Promise<Withdrawal[]> => {
    const PAGE_SIZE = 1000;
    let allData: any[] = [];
    let from = 0;
    let hasMore = true;

    while (hasMore) {
      let query = supabase
        .from('withdrawals')
        .select('*')
        .order('date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);

      if (currentUnit) query = query.eq('unit', currentUnit);
      if (filters.dateFrom) {
        const start = new Date(filters.dateFrom);
        start.setHours(0, 0, 0, 0);
        query = query.gte('date', start.toISOString());
      }
      if (filters.dateTo) {
        const end = new Date(filters.dateTo);
        end.setHours(23, 59, 59, 999);
        query = query.lte('date', end.toISOString());
      }
      if (filters.mealType && filters.mealType !== 'all') query = query.eq('meal_type', filters.mealType);
      if (filters.period && filters.period !== 'all') query = query.eq('period', filters.period);
      if (filters.isManual === true) query = query.eq('is_manual', true);
      else if (filters.isManual === false) query = query.eq('is_manual', false);
      if (filters.search) {
        const s = filters.search.replace(/[,%]/g, ' ').trim();
        if (s) query = query.or(`employee_name.ilike.%${s}%,employee_registration.ilike.%${s}%`);
      }

      const { data, error } = await query;
      if (error) throw error;

      allData = allData.concat(data || []);
      hasMore = (data?.length ?? 0) === PAGE_SIZE;
      from += PAGE_SIZE;
    }

    let mapped = (await attachDepartments(allData)).map(mapDbToWithdrawal);
    if (typeof filters.isFacial === 'boolean') {
      mapped = mapped.filter(w => w.isFacial === filters.isFacial);
    }
    // Department is on the joined table — filter client-side after fetching.
    if (filters.department && filters.department !== 'all') {
      mapped = mapped.filter(w => (w.employeeDepartment || 'Sem departamento') === filters.department);
    }
    return mapped;
  }, [currentUnit]);

  return { withdrawals: withdrawals.filter(w => w.unit === currentUnit), loading, addWithdrawal, getTodayWithdrawals, deleteWithdrawal, deleteAllWithdrawals, deleteByEmployeeId, refetch: fetchWithdrawals, fetchWithdrawalsForExport };
}
