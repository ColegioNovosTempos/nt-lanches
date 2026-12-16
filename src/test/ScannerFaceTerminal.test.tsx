import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Scanner from '@/pages/Scanner';

const state = vi.hoisted(() => ({
  terminal: null as null | { token: string; expiresAt?: string },
  connect: vi.fn(),
}));

const employee = {
  id: 'employee', name: 'Funcionário Teste', registration: '123', department: 'Geral',
  qrCode: '123', canWithdraw: true, allowedPeriods: ['morning', 'afternoon'], unit: 'Betim',
  createdAt: new Date(),
};

vi.mock('@/hooks/useEmployees', () => ({ useEmployees: () => ({
  employees: [employee], loading: false, refetch: vi.fn(), getEmployeeById: async () => employee,
}) }));
vi.mock('@/hooks/useWithdrawals', () => ({ useWithdrawals: () => ({
  withdrawals: [], addWithdrawal: vi.fn(), getTodayWithdrawals: async () => [],
}) }));
vi.mock('@/contexts/UnitContext', () => ({ useUnit: () => ({ currentUnit: 'Betim' }) }));
vi.mock('@/contexts/AdminContext', () => ({ useAdmin: () => ({
  settings: { morningStart: '00:00', morningEnd: '23:59', afternoonStart: '23:59', afternoonEnd: '24:00', blockAfterWithdrawal: true, maxWithdrawalsPerDay: 2 },
}) }));
vi.mock('@/components/Layout', () => ({ Layout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/QRScanner', () => ({ QRScanner: () => <div data-testid="camera" /> }));
vi.mock('@/hooks/useFaceReader', () => ({ useFaceReader: () => '' }));
vi.mock('@/components/scanner/ManualEntryScreen', () => ({ ManualEntryScreen: () => <button>Escolher funcionário</button> }));
vi.mock('@/components/MealTypeSelector', () => ({ MealTypeSelector: () => <button>Completo</button> }));
vi.mock('@/lib/faceEnrollment', () => ({
  readFaceTerminal: () => state.terminal,
  connectFaceTerminal: state.connect,
  findRemoteFace: vi.fn(),
}));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem('nt-lanches:face-terminal');
  state.terminal = null;
  state.connect.mockResolvedValue({ token: 't'.repeat(64) });
});

it('não mostra mais o bloco com botões de ativação', async () => {
  render(<Scanner />);
  await waitFor(() => expect(state.connect).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('button', { name: 'Renovar ativação remota' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ativar cadastros por link' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Voltar aos cadastros locais' })).toBeNull();
  expect(screen.queryByText('Reconhecimento facial usando cadastros feitos por link.')).toBeNull();
});

it('ativa o reconhecimento por link sozinho, sem ninguém digitar o PIN', async () => {
  render(<Scanner />);
  await waitFor(() => expect(state.connect).toHaveBeenCalledTimes(1));
});

it('nunca renova uma ativação existente, mesmo com uma validade antiga já vencida', () => {
  state.terminal = { token: 'a'.repeat(64), expiresAt: new Date(0).toISOString() };
  render(<Scanner />);
  expect(state.connect).not.toHaveBeenCalled();
});

it('aceita a ativação antiga salva no navegador sem considerar sua data de vencimento', async () => {
  localStorage.setItem('nt-lanches:face-terminal', JSON.stringify({
    token: 'a'.repeat(64), expiresAt: new Date(0).toISOString(),
  }));
  const actual = await vi.importActual<typeof import('@/lib/faceEnrollment')>('@/lib/faceEnrollment');
  expect(actual.readFaceTerminal()?.token).toBe('a'.repeat(64));
});
