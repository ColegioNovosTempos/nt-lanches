import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useWithdrawals } from '@/hooks/useWithdrawals';

const db = vi.hoisted(() => ({ unit: 'Betim', reads: [] as Array<{ unit: string; resolve: (value: unknown) => void }> }));
vi.mock('@/contexts/UnitContext', () => ({ useUnit: () => ({ currentUnit: db.unit }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      let unit = '';
      const query = {
        select: () => query,
        order: () => query,
        range: () => query,
        eq: (_column: string, value: string) => { unit = value; return query; },
        then: (resolve: (value: unknown) => void) => { db.reads.push({ unit, resolve }); },
      };
      return query;
    },
    channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
    removeChannel: vi.fn(),
  },
}));

beforeEach(() => { db.unit = 'Betim'; db.reads = []; });
afterEach(cleanup);

it('discards the pending Betim response and fetches Contagem after a unit switch', async () => {
  const { result, rerender } = renderHook(() => useWithdrawals());
  await waitFor(() => expect(db.reads).toHaveLength(1));
  expect(db.reads[0].unit).toBe('Betim');
  db.unit = 'Contagem';
  rerender();
  await act(async () => db.reads[0].resolve({ data: [{ id: 'betim', unit: 'Betim', date: '2026-10-09T10:00:00Z' }], error: null }));
  await waitFor(() => expect(db.reads).toHaveLength(2));
  expect(db.reads[1].unit).toBe('Contagem');
  expect(result.current.withdrawals).toEqual([]);
  await act(async () => db.reads[1].resolve({ data: [{ id: 'contagem', unit: 'Contagem', date: '2026-10-09T10:00:00Z' }], error: null }));
  await waitFor(() => expect(result.current.withdrawals.map(w => w.id)).toEqual(['contagem']));
});

it('immediately hides already loaded Betim withdrawals when selecting Contagem', async () => {
  const { result, rerender } = renderHook(() => useWithdrawals());
  await waitFor(() => expect(db.reads).toHaveLength(1));
  await act(async () => db.reads[0].resolve({ data: [{ id: 'betim', unit: 'Betim', date: '2026-10-09T10:00:00Z' }], error: null }));
  expect(result.current.withdrawals.map(w => w.id)).toEqual(['betim']);
  db.unit = 'Contagem';
  rerender();
  expect(result.current.withdrawals).toEqual([]);
});