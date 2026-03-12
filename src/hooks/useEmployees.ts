import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Employee, Period } from '@/types';
import { useUnit } from '@/contexts/UnitContext';

function mapDbToEmployee(row: any): Employee {
  return {
    id: row.id,
    name: row.name,
    registration: row.registration,
    department: row.department,
    qrCode: row.qr_code,
    canWithdraw: row.can_withdraw,
    allowedPeriods: (row.allowed_periods || ['morning', 'afternoon']) as Period[],
    maxWithdrawalsPerDay: row.max_withdrawals_per_day ?? undefined,
    specialSchedule: row.special_schedule_start && row.special_schedule_end
      ? { startTime: row.special_schedule_start, endTime: row.special_schedule_end }
      : undefined,
    unit: row.unit || 'Betim',
    createdAt: new Date(row.created_at),
  };
}

function mapEmployeeToDb(emp: Partial<Employee> & { name: string; registration: string }) {
  return {
    name: emp.name,
    registration: emp.registration,
    department: emp.department || 'Geral',
    qr_code: emp.qrCode || `${emp.name} ${emp.registration}`,
    can_withdraw: emp.canWithdraw ?? true,
    allowed_periods: emp.allowedPeriods || ['morning', 'afternoon'],
    max_withdrawals_per_day: emp.maxWithdrawalsPerDay ?? null,
    special_schedule_start: emp.specialSchedule?.startTime ?? null,
    special_schedule_end: emp.specialSchedule?.endTime ?? null,
    unit: emp.unit || 'Betim',
  };
}

export function useEmployees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const { currentUnit } = useUnit();

  const fetchEmployees = useCallback(async () => {
    let query = supabase.from('employees').select('*').order('name');
    
    if (currentUnit) {
      query = query.eq('unit', currentUnit);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error('Error fetching employees:', error);
      return;
    }
    setEmployees((data || []).map(mapDbToEmployee));
    setLoading(false);
  }, [currentUnit]);

  useEffect(() => {
    fetchEmployees();

    const channel = supabase
      .channel('employees-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, () => {
        fetchEmployees();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchEmployees]);

  const addEmployee = useCallback(async (emp: Omit<Employee, 'id' | 'createdAt'>) => {
    const { error } = await supabase.from('employees').insert(mapEmployeeToDb(emp as any));
    if (error) throw error;
  }, []);

  const updateEmployee = useCallback(async (id: string, updates: Partial<Employee>) => {
    const dbUpdates: any = {};
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.registration !== undefined) dbUpdates.registration = updates.registration;
    if (updates.department !== undefined) dbUpdates.department = updates.department;
    if (updates.qrCode !== undefined) dbUpdates.qr_code = updates.qrCode;
    if (updates.canWithdraw !== undefined) dbUpdates.can_withdraw = updates.canWithdraw;
    if (updates.allowedPeriods !== undefined) dbUpdates.allowed_periods = updates.allowedPeriods;
    if (updates.maxWithdrawalsPerDay !== undefined) dbUpdates.max_withdrawals_per_day = updates.maxWithdrawalsPerDay;
    if (updates.specialSchedule !== undefined) {
      dbUpdates.special_schedule_start = updates.specialSchedule?.startTime ?? null;
      dbUpdates.special_schedule_end = updates.specialSchedule?.endTime ?? null;
    }
    if (updates.unit !== undefined) dbUpdates.unit = updates.unit;

    const { error } = await supabase.from('employees').update(dbUpdates).eq('id', id);
    if (error) throw error;
  }, []);

  const deleteEmployee = useCallback(async (id: string) => {
    const { error } = await supabase.from('employees').delete().eq('id', id);
    if (error) throw error;
  }, []);

  const deleteAllEmployees = useCallback(async () => {
    const { error } = await supabase.from('employees').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw error;
  }, []);

  const importEmployees = useCallback(async (newEmployees: Employee[]) => {
    const rows = newEmployees.map(emp => mapEmployeeToDb(emp));
    const { error } = await supabase.from('employees').insert(rows);
    if (error) throw error;
  }, []);

  return { employees, loading, addEmployee, updateEmployee, deleteEmployee, deleteAllEmployees, importEmployees, refetch: fetchEmployees };
}
