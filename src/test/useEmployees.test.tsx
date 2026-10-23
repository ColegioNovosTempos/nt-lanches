import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useEmployees } from '@/hooks/useEmployees';

const db = vi.hoisted(() => ({
  row: { id: 'employee', name: 'Funcionário', registration: '123', department: 'Geral', qr_code: '123', can_withdraw: true, allowed_periods: ['morning', 'afternoon'], unit: 'Betim', created_at: '2026-10-23T10:00:00Z' },
  fail: false,
  rows: [] as any[],
  read: null as null | Promise<{ data: any[]; error: null }>,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => {
    const query = { select: () => query, eq: () => query, order: async () => db.read ?? ({ data: db.rows.map(row => ({ ...row })), error: null }), single: async () => ({ data: { ...db.row }, error: null }) };
    return query;
  },
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
} }));
vi.mock('@/lib/adminSession', () => ({
  requireAdminSession: vi.fn(async () => undefined),
  adminSupabase: { from: () => ({ delete: () => ({ eq: (_column: string, id: string) => ({ select: () => ({ single: async () => {
    if (db.fail) return { data: null, error: new Error('Acesso expirado') };
    db.rows = db.rows.filter(row => row.id !== id);
    return { data: { id }, error: null };
  } }) }) }), update: (updates: object) => ({ eq: () => ({ select: () => ({ single: async () => {
    if (db.fail) return { data: null, error: new Error('Acesso expirado') };
    Object.assign(db.row, updates);
    return { data: { ...db.row }, error: null };
  } }) }) }) }) },
}));
beforeEach(() => { db.row.can_withdraw = true; db.fail = false; db.read = null; db.rows = [db.row]; });
afterEach(cleanup);

it('immediately shows Bloqueado after saving without a realtime event', async () => {
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees).toHaveLength(1));
  await act(async () => { await result.current.updateEmployee('employee', { canWithdraw: false }); });
  expect(result.current.employees[0].canWithdraw).toBe(false);
});

it('immediately shows Liberado after unblocking', async () => {
  db.row.can_withdraw = false;
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees[0]?.canWithdraw).toBe(false));
  await act(async () => { await result.current.updateEmployee('employee', { canWithdraw: true }); });
  expect(result.current.employees[0].canWithdraw).toBe(true);
});

it('keeps the saved permission when the server rejects a change', async () => {
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees).toHaveLength(1));
  db.fail = true;
  await act(async () => { await expect(result.current.updateEmployee('employee', { canWithdraw: false })).rejects.toThrow('Acesso expirado'); });
  expect(result.current.employees[0].canWithdraw).toBe(true);
});

it('re-reads the current blocked permission instead of trusting the cached employee', async () => {
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees[0]?.canWithdraw).toBe(true));
  db.row.can_withdraw = false;
  await act(async () => { expect((await result.current.getEmployeeById('employee')).canWithdraw).toBe(false); });
  expect(result.current.employees[0].canWithdraw).toBe(false);
});

it('removes a confirmed deletion immediately and keeps it removed after reloading', async () => {
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees).toHaveLength(1));
  await act(async () => { await result.current.deleteEmployee('employee'); });
  expect(result.current.employees).toHaveLength(0);
  await act(async () => { await result.current.refetch(); });
  expect(result.current.employees).toHaveLength(0);
});

it('does not restore a deleted employee from an older pending read', async () => {
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees).toHaveLength(1));
  let resolveRead: ((value: { data: any[]; error: null }) => void) | undefined;
  db.read = new Promise(resolve => { resolveRead = resolve; });
  let pending: Promise<void> | undefined;
  act(() => { pending = result.current.refetch(); });
  await act(async () => { await result.current.deleteEmployee('employee'); });
  await act(async () => { resolveRead?.({ data: [{ ...db.row }], error: null }); await pending; });
  expect(result.current.employees).toHaveLength(0);
});

it('keeps the employee when deletion is rejected', async () => {
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees).toHaveLength(1));
  db.fail = true;
  await act(async () => { await expect(result.current.deleteEmployee('employee')).rejects.toThrow('Acesso expirado'); });
  expect(result.current.employees).toHaveLength(1);
});

it('keeps a manual block despite an older pending read showing released', async () => {
  const { result } = renderHook(() => useEmployees());
  await waitFor(() => expect(result.current.employees).toHaveLength(1));
  const oldRow = { ...db.row };
  let resolveRead: ((value: { data: any[]; error: null }) => void) | undefined;
  db.read = new Promise(resolve => { resolveRead = resolve; });
  let pending: Promise<void> | undefined;
  act(() => { pending = result.current.refetch(); });
  await act(async () => { await result.current.updateEmployee('employee', { canWithdraw: false }); });
  await act(async () => { resolveRead?.({ data: [oldRow], error: null }); await pending; });
  expect(result.current.employees[0].canWithdraw).toBe(false);
  db.read = null;
  await act(async () => { await result.current.updateEmployee('employee', { name: 'Nome corrigido' }); await result.current.refetch(); });
  expect(result.current.employees[0].canWithdraw).toBe(false);
});