import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Scanner from '@/pages/Scanner';
import type { Withdrawal } from '@/types';

const state = vi.hoisted(() => {
  const employee = { id: 'employee', name: 'Funcionário Teste', registration: '123', department: 'Geral', qrCode: '123', canWithdraw: true, allowedPeriods: ['morning', 'afternoon'], unit: 'Betim', createdAt: new Date() };
  const secondEmployee = { ...employee, id: 'second', name: 'Segundo Funcionário', registration: '456', qrCode: '456' };
  return {
    employee,
    secondEmployee,
    currentPermission: false,
    unit: 'Betim',
    withdrawals: [] as Withdrawal[],
    freshWithdrawals: [] as Withdrawal[],
    blockAfterWithdrawal: true,
    insert: vi.fn(async () => 'created'),
  };
});
vi.mock('@/hooks/useEmployees', () => ({ useEmployees: () => ({
  employees: [state.employee, state.secondEmployee],
  loading: false,
  refetch: vi.fn(),
  getEmployeeById: async (id: string) => ({
    ...([state.employee, state.secondEmployee].find(employee => employee.id === id) || state.employee),
    canWithdraw: state.currentPermission,
  }),
}) }));
vi.mock('@/hooks/useWithdrawals', () => ({ useWithdrawals: () => ({
  withdrawals: state.withdrawals,
  addWithdrawal: state.insert,
  getTodayWithdrawals: async () => state.freshWithdrawals,
}) }));
vi.mock('@/contexts/UnitContext', () => ({ useUnit: () => ({ currentUnit: state.unit }) }));
vi.mock('@/contexts/AdminContext', () => ({ useAdmin: () => ({ settings: { morningStart: '00:00', morningEnd: '23:59', afternoonStart: '23:59', afternoonEnd: '24:00', blockAfterWithdrawal: state.blockAfterWithdrawal, maxWithdrawalsPerDay: 2 } }) }));
vi.mock('@/components/Layout', () => ({ Layout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/QRScanner', () => ({ QRScanner: ({ onScan, overlay }: { onScan: (value: string) => void; overlay?: React.ReactNode }) => (
  <div data-testid="camera">
    {overlay}
    <button onClick={() => onScan('123')}>Simular QR</button>
    <button onClick={() => onScan('456')}>Simular segundo QR</button>
  </div>
) }));
const face = vi.hoisted(() => ({ read: undefined as undefined | ((descriptor: number[], signal: AbortSignal) => string | Promise<string>), miss: undefined as undefined | (() => void) }));
vi.mock('@/hooks/useFaceReader', () => ({ useFaceReader: ({ onDescriptor, onMiss, active }: { onDescriptor: typeof face.read; onMiss: typeof face.miss; active: boolean }) => {
  face.read = active ? onDescriptor : undefined;
  face.miss = active ? onMiss : undefined;
  return '';
} }));
vi.mock('@/components/scanner/ManualEntryScreen', () => ({ ManualEntryScreen: ({ onSelectEmployee }: { onSelectEmployee: (employee: typeof state.employee) => void }) => <button onClick={() => onSelectEmployee(state.employee)}>Escolher funcionário</button> }));
vi.mock('@/components/MealTypeSelector', () => ({ MealTypeSelector: ({ onSelect }: { onSelect: (type: string) => void }) => <button onClick={() => onSelect('completo')}>Completo</button> }));

beforeEach(() => {
  vi.useRealTimers();
  state.currentPermission = false;
  state.unit = 'Betim';
  state.insert.mockClear();
  state.withdrawals = [];
  state.freshWithdrawals = [];
  state.blockAfterWithdrawal = true;
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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

  expect(await screen.findByRole('heading', { name: 'Disponível para retirada' })).toBeInTheDocument();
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
  expect(screen.queryByRole('heading', { name: 'Disponível para retirada' })).toBeNull();
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  expect(await screen.findByRole('heading', { name: 'Disponível para retirada' })).toBeInTheDocument();
});

it('descarta uma leitura facial cancelada', async () => {
  const sample = await enroll();
  render(<Scanner />);
  const controller = new AbortController();
  controller.abort();
  await act(async () => { await face.read?.(sample, controller.signal); });
  await act(async () => { await face.read?.(sample, new AbortController().signal); });
  expect(screen.queryByRole('heading', { name: 'Disponível para retirada' })).toBeNull();
});

it('mantém a câmera, evita repetição e mostra o próximo da fila após confirmar', async () => {
  vi.useFakeTimers();
  state.currentPermission = true;
  render(<Scanner />);

  fireEvent.click(screen.getByRole('button', { name: 'Simular QR' }));
  expect(screen.getByTestId('camera')).toBeInTheDocument();
  expect(screen.getByText('Liberado')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Disponível para retirada' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();

  act(() => { vi.advanceTimersByTime(3000); });
  expect(screen.queryByText('Liberado')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Simular QR' }));
  expect(screen.getByText('Funcionário Teste já está na fila.')).toBeInTheDocument();
  expect(screen.queryByText('2 na fila')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Simular segundo QR' }));
  expect(screen.getByText('2 na fila')).toBeInTheDocument();
  expect(screen.getByText('Funcionário Teste')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Completo' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })); });

  expect(state.insert).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Segundo Funcionário')).toBeInTheDocument();
  expect(screen.getByText('Retirada registrada!')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
  expect(screen.getByTestId('camera')).toBeInTheDocument();
});

it('mostra o aviso de quem já retirou e o aviso inferior por três segundos', async () => {
  vi.useFakeTimers();
  state.withdrawals = [{ id: 'existing', employeeId: 'employee', employeeName: 'Funcionário Teste', employeeRegistration: '123', mealType: 'completo', period: 'morning', date: new Date(), unit: 'Betim' }];
  render(<Scanner />);
  fireEvent.click(screen.getByRole('button', { name: 'Simular QR' }));

  expect(screen.getByText('Já pegou o lanche')).toBeInTheDocument();
  expect(screen.getByText('Já realizou retirada no período da manhã hoje.')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Disponível para retirada' })).toBeNull();
  act(() => { vi.advanceTimersByTime(3000); });
  expect(screen.queryByText('Já pegou o lanche')).toBeNull();
  expect(screen.queryByText('Já realizou retirada no período da manhã hoje.')).toBeNull();
});

it('faz apenas uma confirmação quando o botão é pressionado repetidamente', async () => {
  state.currentPermission = true;
  let finishInsert: ((result: string) => void) | undefined;
  state.insert.mockImplementationOnce(() => new Promise<string>(resolve => { finishInsert = resolve; }));
  render(<Scanner />);
  fireEvent.click(screen.getByRole('button', { name: 'Simular QR' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Completo' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
  });

  await waitFor(() => expect(state.insert).toHaveBeenCalledTimes(1));
  await act(async () => { finishInsert?.('created'); });
  expect(screen.getByText('Retirada registrada!')).toBeInTheDocument();
});

it('remove da fila quando o banco rejeita um bloqueio no instante da gravação', async () => {
  vi.useFakeTimers();
  state.currentPermission = true;
  state.insert.mockRejectedValueOnce({ message: 'Este funcionário está bloqueado para retiradas.' });
  render(<Scanner />);
  fireEvent.click(screen.getByRole('button', { name: 'Simular QR' }));
  act(() => { vi.advanceTimersByTime(3000); });
  fireEvent.click(screen.getByRole('button', { name: 'Simular segundo QR' }));
  fireEvent.click(screen.getByRole('button', { name: 'Completo' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })); });

  expect(screen.getByText('Este funcionário está bloqueado para retiradas.')).toBeInTheDocument();
  expect(screen.getByText('Segundo Funcionário')).toBeInTheDocument();
  expect(screen.queryByText('Não foi possível salvar a retirada. Tente novamente.')).toBeNull();
});

it('usa as retiradas recém-lidas do banco ao confirmar', async () => {
  state.currentPermission = true;
  render(<Scanner />);
  fireEvent.click(screen.getByRole('button', { name: 'Simular QR' }));
  state.freshWithdrawals = [{ id: 'fresh', employeeId: 'employee', employeeName: 'Funcionário Teste', employeeRegistration: '123', mealType: 'completo', period: 'morning', date: new Date(), unit: 'Betim' }];
  fireEvent.click(await screen.findByRole('button', { name: 'Completo' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })); });

  expect(state.insert).not.toHaveBeenCalled();
  expect(screen.getByText('Já realizou retirada no período da manhã hoje.')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Disponível para retirada' })).toBeNull();
});
