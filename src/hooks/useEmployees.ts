import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Employee, Period } from '@/types';
import { adminSupabase, requireAdminSession } from '@/lib/adminSession';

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
  const revision = useRef(0);

  const fetchEmployees = useCallback(async () => {
    const requestRevision = ++revision.current;
    const { data, error } = await supabase.from('employees').select('*').order('name');
    if (requestRevision !== revision.current) return;
    if (error) {
      console.error('Error fetching employees:', error);
      return;
    }
    setEmployees((data || []).map(mapDbToEmployee));
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchEmployees();

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void fetchEmployees();
    };
    const interval = setInterval(refreshWhenVisible, 30000);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    const channel = supabase
      .channel(`employees-changes-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, () => {
        fetchEmployees();
      })
      .subscribe();

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      supabase.removeChannel(channel);
    };
  }, [fetchEmployees]);

  const getEmployeeById = useCallback(async (id: string) => {
    const { data, error } = await supabase.from('employees').select('*').eq('id', id).single();
    if (error || !data) throw error || new Error('Não foi possível conferir o funcionário. Tente novamente.');
    const employee = mapDbToEmployee(data);
    setEmployees(previous => previous.map(item => item.id === id ? employee : item));
    return employee;
  }, []);

  const addEmployee = useCallback(async (emp: Omit<Employee, 'id' | 'createdAt'>) => {
    await requireAdminSession();
    const { error } = await adminSupabase.from('employees').insert(mapEmployeeToDb(emp as any));
    if (error) throw error;
  }, []);

  const updateEmployee = useCallback(async (id: string, updates: Partial<Employee>) => {
    await requireAdminSession();
    ++revision.current;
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

    const { data, error } = await adminSupabase.from('employees').update(dbUpdates).eq('id', id).select('*').single();
    ++revision.current;
    if (error || !data) throw error || new Error('Não foi possível alterar o funcionário.');
    const savedEmployee = mapDbToEmployee(data);
    setEmployees(previous => previous.map(employee => employee.id === id ? savedEmployee : employee));
  }, []);

  const deleteEmployee = useCallback(async (id: string) => {
    await requireAdminSession();
    ++revision.current;
    const { data, error } = await adminSupabase.from('employees').delete().eq('id', id).select('id').single();
    ++revision.current;
    if (error || !data) throw error || new Error('Não foi possível excluir o funcionário.');
    setEmployees(previous => previous.filter(employee => employee.id !== id));
  }, []);

  const deleteAllEmployees = useCallback(async () => {
    await requireAdminSession();
    ++revision.current;
    const { error } = await adminSupabase.from('employees').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    ++revision.current;
    if (error) throw error;
    setEmployees([]);
  }, []);

  const importEmployees = useCallback(async (newEmployees: Employee[]) => {
    await requireAdminSession();
    const rows = newEmployees.map(emp => mapEmployeeToDb(emp));
    const { error } = await adminSupabase.from('employees').insert(rows);
    if (error) throw error;
  }, []);

  return { employees, loading, addEmployee, updateEmployee, deleteEmployee, deleteAllEmployees, importEmployees, getEmployeeById, refetch: fetchEmployees };
}
