import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FaceEnrollmentDialog } from '@/components/FaceEnrollmentDialog';
import type { Employee } from '@/types';

vi.mock('@/components/FaceCamera', () => ({
  FaceCamera: ({ startAutomatically }: { startAutomatically: boolean }) => (
    <p>{startAutomatically ? 'Câmera iniciada' : 'Câmera aguardando'}</p>
  ),
}));

vi.mock('@/lib/faceEnrollment', () => ({
  manageFaceEnrollment: vi.fn(async () => ({ enrolled: true, expiresAt: null })),
  enrollmentUrl: vi.fn(),
}));

const employee: Employee = {
  id: 'employee', name: 'Ana Silva', registration: '123', department: 'Secretaria',
  qrCode: '123', canWithdraw: true, allowedPeriods: ['morning'], unit: 'betim', createdAt: new Date(),
};

afterEach(cleanup);

it('mostra câmera primeiro e carrega os detalhes somente após a escolha', async () => {
  render(<FaceEnrollmentDialog employee={employee} onClose={vi.fn()} checkEmployee={vi.fn()} />);

  const camera = screen.getByRole('button', { name: 'Abrir câmera' });
  const link = screen.getByRole('button', { name: 'Cadastro por link' });
  expect(screen.getAllByRole('button')).toEqual([camera, link, screen.getByRole('button', { name: 'Close' })]);
  expect(screen.queryByText('Câmera iniciada')).not.toBeInTheDocument();
  expect(screen.queryByText('Cadastro remoto ativo')).not.toBeInTheDocument();

  fireEvent.click(camera);
  expect(screen.getByText('Câmera iniciada')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Voltar às opções' }));
  expect(screen.queryByText('Câmera iniciada')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Cadastro por link' }));
  expect(await screen.findByRole('button', { name: 'Gerar link de recadastro' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Voltar às opções' }));
  expect(screen.queryByRole('button', { name: 'Gerar link de recadastro' })).not.toBeInTheDocument();
});
