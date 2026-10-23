import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useEmployees } from '@/hooks/useEmployees';

const db = vi.hoisted(() => ({
  row: { id: 'employee', name: 'Funcionário', registration: '123', department: 'Geral', qr_code: '123', can_withdraw: true, allowed_periods: ['morning', 'afternoon'], unit: 'Betim', created_at: '2026-10-23T10:00:00Z' },
  fail: false,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => {
    const query = { select: () => query, eq: () => query, order: async () => ({ data: [{ ...db.row }], error: null }), single: async () => ({ data: { ...db.row }, error: null }) };
    return query;
  },
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
} }));
vi.mock('@/lib/adminSession', () => ({
  requireAdminSession: vi.fn(async () => undefined),
  adminSupabase: { from: () => ({ update: (updates: object) => ({ eq: () => ({ select: () => ({ single: async () => {
    if (db.fail) return { data: null, error: new Error('Acesso expirado') };
    Object.assign(db.row, updates);
    return { data: { ...db.row }, error: null };
  } }) }) }) }) },
}));
beforeEach(() => { db.row.can_withdraw = true; db.fail = false; });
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