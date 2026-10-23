import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Scanner from '@/pages/Scanner';

const state = vi.hoisted(() => ({
  employee: { id: 'employee', name: 'Funcionário Teste', registration: '123', department: 'Geral', qrCode: '123', canWithdraw: true, allowedPeriods: ['morning', 'afternoon'], unit: 'Betim', createdAt: new Date() },
  currentPermission: false,
  unit: 'Betim',
  insert: vi.fn(async () => 'created'),
}));
vi.mock('@/hooks/useEmployees', () => ({ useEmployees: () => ({ employees: [state.employee], loading: false, refetch: vi.fn(), getEmployeeById: async () => ({ ...state.employee, canWithdraw: state.currentPermission }) }) }));
vi.mock('@/hooks/useWithdrawals', () => ({ useWithdrawals: () => ({ withdrawals: [], addWithdrawal: state.insert }) }));
vi.mock('@/contexts/UnitContext', () => ({ useUnit: () => ({ currentUnit: state.unit }) }));
vi.mock('@/contexts/AdminContext', () => ({ useAdmin: () => ({ settings: { morningStart: '00:00', morningEnd: '23:59', afternoonStart: '23:59', afternoonEnd: '24:00', blockAfterWithdrawal: true, maxWithdrawalsPerDay: 2 } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/Layout', () => ({ Layout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/QRScanner', () => ({ QRScanner: () => <div /> }));
vi.mock('@/components/scanner/ManualEntryScreen', () => ({ ManualEntryScreen: ({ onSelectEmployee }: { onSelectEmployee: (employee: typeof state.employee) => void }) => <button onClick={() => onSelectEmployee(state.employee)}>Escolher funcionário</button> }));
vi.mock('@/components/MealTypeSelector', () => ({ MealTypeSelector: ({ onSelect }: { onSelect: (type: string) => void }) => <button onClick={() => onSelect('completo')}>Completo</button> }));
beforeEach(() => { state.currentPermission = false; state.unit = 'Betim'; state.insert.mockClear(); });
afterEach(cleanup);

async function confirm() {
  render(<Scanner />);
  fireEvent.click(screen.getByRole('button', { name: 'Entrada Manual (sem QR Code)' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Escolher funcionário' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Completo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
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