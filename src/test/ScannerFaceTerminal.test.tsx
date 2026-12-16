import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Scanner from '@/pages/Scanner';

const state = vi.hoisted(() => ({
  isAdmin: false,
  terminal: null as null | { token: string; expiresAt: string },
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
  isAdmin: state.isAdmin,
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
  state.isAdmin = false;
  state.terminal = null;
  state.connect.mockResolvedValue({ token: 't'.repeat(64), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() });
});

it('não mostra mais o bloco com botões de ativação', async () => {
  state.isAdmin = true;
  render(<Scanner />);
  await waitFor(() => expect(state.connect).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('button', { name: 'Renovar ativação remota' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ativar cadastros por link' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Voltar aos cadastros locais' })).toBeNull();
  expect(screen.queryByText('Reconhecimento facial usando cadastros feitos por link.')).toBeNull();
});

it('ativa o reconhecimento por link sozinho quando o administrador está autorizado', async () => {
  state.isAdmin = true;
  render(<Scanner />);
  await waitFor(() => expect(state.connect).toHaveBeenCalledTimes(1));
});

it('não ativa nada sem administrador autorizado', () => {
  render(<Scanner />);
  expect(state.connect).not.toHaveBeenCalled();
});

it('não renova enquanto a comprovação ainda vale muito tempo', () => {
  state.isAdmin = true;
  state.terminal = { token: 'a'.repeat(64), expiresAt: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString() };
  render(<Scanner />);
  expect(state.connect).not.toHaveBeenCalled();
});
