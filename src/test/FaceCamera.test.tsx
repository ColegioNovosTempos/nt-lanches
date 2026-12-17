import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FaceCamera } from '@/components/FaceCamera';
import { prepareFaceEngine, readFace } from '@/lib/faceEngine';

vi.mock('@/lib/faceEngine', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/faceEngine')>();
  return { ...actual, prepareFaceEngine: vi.fn(), readFace: vi.fn() };
});

const getUserMedia = vi.fn();
const track = { stop: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };
const stream = { getTracks: () => [track], getVideoTracks: () => [track] };

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  vi.mocked(prepareFaceEngine).mockResolvedValue({} as Awaited<ReturnType<typeof prepareFaceEngine>>);
  vi.mocked(readFace).mockResolvedValue({ reason: 'no-face', message: 'Posicione o rosto na câmera.' });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function () {
    Object.defineProperty(this, 'readyState', { configurable: true, value: 4 });
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('abre, fecha e reabre a câmera liberando as faixas anteriores', async () => {
  getUserMedia.mockResolvedValue(stream);
  render(<FaceCamera onDescriptor={() => ''} />);

  fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Fechar câmera' })).toBeVisible());
  expect(screen.getByLabelText('Imagem da câmera')).toBeVisible();
  expect(getUserMedia).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: 'Fechar câmera' }));
  await waitFor(() => expect(track.stop).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }));
  await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));
});

it('tenta o formato simples quando o aparelho rejeita as preferências da câmera', async () => {
  getUserMedia.mockRejectedValueOnce(new DOMException('Formato não aceito', 'OverconstrainedError')).mockResolvedValueOnce(stream);
  render(<FaceCamera onDescriptor={() => ''} />);

  fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Fechar câmera' })).toBeVisible());
  expect(getUserMedia).toHaveBeenNthCalledWith(2, { audio: false, video: true });
});

it('mostra a permissão negada sem fingir que a câmera abriu', async () => {
  getUserMedia.mockRejectedValue(new DOMException('Permissão negada', 'NotAllowedError'));
  render(<FaceCamera onDescriptor={() => ''} />);

  fireEvent.click(screen.getByRole('button', { name: 'Abrir câmera' }));
  await waitFor(() => expect(screen.getByText('Permita o acesso à câmera no navegador e tente novamente.')).toBeVisible());
  expect(screen.getByRole('button', { name: 'Abrir câmera' })).toBeVisible();
  expect((screen.getByLabelText('Imagem da câmera') as HTMLVideoElement).srcObject).toBeNull();
});
