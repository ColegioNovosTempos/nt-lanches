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
// Real FaceSamples + real FaceEnrollment; only the camera feed is faked.
vi.mock('@/components/FaceCamera', () => ({
  FaceCamera: ({ onDescriptor, onMiss }: { onDescriptor: (sample: number[], signal: AbortSignal, pose: unknown) => string; onMiss: () => void }) => (
    <div>
      {Object.entries({ front: { yaw: 0, pitch: 0.4 }, left: { yaw: 0.5, pitch: 0.4 }, right: { yaw: -0.5, pitch: 0.4 }, up: { yaw: 0, pitch: 0.32 }, down: { yaw: 0, pitch: 0.48 } }).map(([name, pose]) => (
        <button key={name} onClick={() => onDescriptor(new Array<number>(128).fill(0), new AbortController().signal, pose)}>Ler {name}</button>
      ))}
      <button onClick={onMiss}>Perder rosto</button>
    </div>
  ),
}));

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); api.check.mockResolvedValue(true); api.submit.mockResolvedValue(undefined); });

function read(direction: string) {
  for (let i = 0; i < 2; i++) fireEvent.click(screen.getByRole('button', { name: `Ler ${direction}` }));
}

it('salva sozinho e mostra a tela final quando o anel inteiro fica verde', async () => {
  render(<MemoryRouter initialEntries={[`/cadastro-facial#convite=${'a'.repeat(64)}`]}><FaceEnrollment /></MemoryRouter>);
  await screen.findByText(/autoriza o uso das medidas do seu rosto/);
  expect(screen.queryByRole('button', { name: /Concordar e concluir/ })).toBeNull();

  read('front'); read('left'); read('right'); read('up'); read('down');

  await waitFor(() => expect(api.submit).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('Cadastro facial concluído')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Concordar e concluir/ })).toBeNull();
});

it('não salva enquanto faltam ângulos', async () => {
  render(<MemoryRouter initialEntries={[`/cadastro-facial#convite=${'a'.repeat(64)}`]}><FaceEnrollment /></MemoryRouter>);
  await screen.findByText(/autoriza o uso das medidas do seu rosto/);
  read('front'); read('left');
  expect(api.submit).not.toHaveBeenCalled();
  expect(screen.queryByText('Cadastro facial concluído')).toBeNull();
});
