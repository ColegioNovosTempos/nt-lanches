import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Scanner from '@/pages/Scanner';
import type { Withdrawal } from '@/types';

const state = vi.hoisted(() => ({
  employee: { id: 'employee', name: 'Funcionário Teste', registration: '123', department: 'Geral', qrCode: '123', canWithdraw: true, allowedPeriods: ['morning', 'afternoon'], unit: 'Betim', createdAt: new Date() },
  currentPermission: false,
  unit: 'Betim',
  withdrawals: [] as Withdrawal[],
  blockAfterWithdrawal: true,
  insert: vi.fn(async () => 'created'),
}));
vi.mock('@/hooks/useEmployees', () => ({ useEmployees: () => ({ employees: [state.employee], loading: false, refetch: vi.fn(), getEmployeeById: async () => ({ ...state.employee, canWithdraw: state.currentPermission }) }) }));
vi.mock('@/hooks/useWithdrawals', () => ({ useWithdrawals: () => ({ withdrawals: state.withdrawals, addWithdrawal: state.insert }) }));
vi.mock('@/contexts/UnitContext', () => ({ useUnit: () => ({ currentUnit: state.unit }) }));
vi.mock('@/contexts/AdminContext', () => ({ useAdmin: () => ({ settings: { morningStart: '00:00', morningEnd: '23:59', afternoonStart: '23:59', afternoonEnd: '24:00', blockAfterWithdrawal: state.blockAfterWithdrawal, maxWithdrawalsPerDay: 2 } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/Layout', () => ({ Layout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/QRScanner', () => ({ QRScanner: ({ onScan }: { onScan: (value: string) => void }) => <button onClick={() => onScan('123')}>Simular QR</button> }));
const face = vi.hoisted(() => ({ read: undefined as undefined | ((descriptor: number[], signal: AbortSignal) => string | Promise<string>), miss: undefined as undefined | (() => void) }));
vi.mock('@/hooks/useFaceReader', () => ({ useFaceReader: ({ onDescriptor, onMiss, active }: { onDescriptor: typeof face.read; onMiss: typeof face.miss; active: boolean }) => {
  face.read = active ? onDescriptor : undefined;
  face.miss = active ? onMiss : undefined;
  return '';
} }));
vi.mock('@/components/scanner/ManualEntryScreen', () => ({ ManualEntryScreen: ({ onSelectEmployee }: { onSelectEmployee: (employee: typeof state.employee) => void }) => <button onClick={() => onSelectEmployee(state.employee)}>Escolher funcionário</button> }));
vi.mock('@/components/MealTypeSelector', () => ({ MealTypeSelector: ({ onSelect }: { onSelect: (type: string) => void }) => <button onClick={() => onSelect('completo')}>Completo</button> }));
beforeEach(() => { state.currentPermission = false; state.unit = 'Betim'; state.insert.mockClear(); state.withdrawals = []; state.blockAfterWithdrawal = true; localStorage.clear(); });
afterEach(cleanup);

async function confirm() {
  render(<Scanner />);
  fireEvent.click(screen.getByRole('button', { name: 'Entrada Manual (sem QR Code)' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Escolher funcionário' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Completo' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })); });
}

it.each(['Betim', 'Contagem'])('rejects an employee blocked after selection in %s', async unit => {
  state.unit = unit;
  await confirm();
  expect(await screen.findByText('Este funcionário está bloqueado para retiradas.')).toBeInTheDocument();
  expect(state.insert).not.toHaveBeenCalled();
});

it('allows a currently released employee to proceed', async () => {
  state.currentPermission = true;
  await confirm();
  await waitFor(() => expect(state.insert).toHaveBeenCalledTimes(1));
  expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({ employeeId: 'employee', unit: 'Betim' }));
});

it('libera pelo rosto após duas leituras iguais e registra a origem facial', async () => {
  const { saveFaceProfile } = await import('@/lib/faceProfiles');
  const sample = new Array<number>(128).fill(0);
  localStorage.clear();
  saveFaceProfile(state.employee.id, [sample, sample, sample]);
  state.currentPermission = true;
  render(<Scanner />);

  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  expect(screen.queryByRole('button', { name: 'Completo' })).toBeNull();
  await act(async () => { await face.read?.(sample, new AbortController().signal); });

  expect(await screen.findByText('Reconhecimento facial')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Completo' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })); });
  await waitFor(() => expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({ employeeId: 'employee', isFacial: true, isManual: false })));
});

it('continua liberando pelo QR Code como antes', async () => {
  state.currentPermission = true;
  render(<Scanner />);
  fireEvent.click(screen.getByRole('button', { name: 'Simular QR' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Completo' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })); });
  await waitFor(() => expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({ employeeId: 'employee', isFacial: false, isManual: false })));
});

async function enroll() {
  const { saveFaceProfile } = await import('@/lib/faceProfiles');
  const sample = new Array<number>(128).fill(0);
  saveFaceProfile(state.employee.id, [sample, sample, sample]);
  return sample;
}

it.each(['Betim', 'Contagem'])('bloqueia a segunda retirada facial em %s mesmo com bloqueio por período desligado', async unit => {
  const sample = await enroll();
  state.unit = unit;
  state.blockAfterWithdrawal = false;
  state.withdrawals = [{ id: 'existing', employeeId: 'employee', employeeName: 'Funcionário Teste', employeeRegistration: '123', mealType: 'completo', period: 'morning', date: new Date(), unit }];
  render(<Scanner />);
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  expect(await screen.findByText('Já realizou retirada no período da manhã hoje.')).toBeInTheDocument();
  expect(state.insert).not.toHaveBeenCalled();
});

it('reinicia a confirmação facial quando perde o rosto entre leituras', async () => {
  const sample = await enroll();
  render(<Scanner />);
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  act(() => { face.miss?.(); });
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  expect(screen.queryByText('Reconhecimento facial')).toBeNull();
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  expect(await screen.findByText('Reconhecimento facial')).toBeInTheDocument();
});

it('descarta uma leitura facial cancelada', async () => {
  const sample = await enroll();
  render(<Scanner />);
  const controller = new AbortController();
  controller.abort();
  await act(async () => { await face.read?.(sample, controller.signal); });
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  expect(screen.queryByText('Reconhecimento facial')).toBeNull();
});
