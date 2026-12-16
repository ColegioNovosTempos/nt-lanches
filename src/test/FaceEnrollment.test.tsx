import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import FaceEnrollment from '@/pages/FaceEnrollment';

const api = vi.hoisted(() => ({ check: vi.fn(), submit: vi.fn() }));
vi.mock('@/lib/faceEnrollment', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/faceEnrollment')>(),
  checkFaceInvite: api.check,
  submitFaceEnrollment: api.submit,
}));
vi.mock('@/components/FaceSamples', () => ({
  FaceSamples: ({ expanded, onSamples }: { expanded: boolean; onSamples: (samples: number[][]) => void }) => (
    <button onClick={() => onSamples(Array.from({ length: 5 }, () => Array(128).fill(0)))}>
      {expanded ? 'Câmera automática ampliada' : 'Câmera manual'}
    </button>
  ),
}));
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); api.check.mockResolvedValue(true); api.submit.mockResolvedValue(undefined); });
function open() {
  render(<MemoryRouter initialEntries={[`/cadastro-facial#convite=${'a'.repeat(64)}`]}><FaceEnrollment /></MemoryRouter>);
}
it('conclui sozinho quando todos os ângulos ficam verdes, sem nenhum clique', async () => {
  open();
  const camera = await screen.findByRole('button', { name: 'Câmera automática ampliada' });
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByRole('button', { name: /Concordar e concluir/ })).toBeNull();
  expect(api.submit).not.toHaveBeenCalled();
  fireEvent.click(camera);
  await waitFor(() => expect(api.submit).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('Cadastro facial concluído')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Concordar e concluir/ })).toBeNull();
});
it('mostra a autorização antes da captura começar', async () => {
  open();
  await screen.findByRole('button', { name: 'Câmera automática ampliada' });
  expect(screen.getByText(/autoriza o uso das medidas do seu rosto/)).toBeInTheDocument();
  expect(api.submit).not.toHaveBeenCalled();
});
it('não abre a câmera para convite inválido', async () => {
  api.check.mockResolvedValue(false);
  open();
  expect(await screen.findByText(/Este link venceu/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Câmera automática ampliada' })).toBeNull();
  expect(api.submit).not.toHaveBeenCalled();
});
