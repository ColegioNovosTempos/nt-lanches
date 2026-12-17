import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FaceSamples } from '@/components/FaceSamples';
import type { FacePose } from '@/lib/faceEngine';

vi.mock('@/components/FaceCamera', () => ({
  FaceCamera: ({ onDescriptor, onMiss, pauseMessage, instruction }: { onDescriptor: (sample: number[], signal: AbortSignal, pose: FacePose) => string; onMiss: () => void; pauseMessage?: string; instruction: string }) => (
    <div>
      <p>{pauseMessage ?? ''}</p>
      <p role="status">{instruction}</p>
      {Object.entries({ front: { yaw: 0, pitch: 0.4 }, left: { yaw: 0.5, pitch: 0.4 }, right: { yaw: -0.5, pitch: 0.4 }, up: { yaw: 0, pitch: 0.32 }, down: { yaw: 0, pitch: 0.48 } }).map(([name, pose]) => (
        <button key={name} onClick={() => onDescriptor(new Array<number>(128).fill(0), new AbortController().signal, pose)}>Ler {name}</button>
      ))}
      <button onClick={onMiss}>Perder rosto</button>
    </div>
  ),
}));

afterEach(cleanup);
function Harness({ fullscreen = false }: { fullscreen?: boolean }) {
  const [samples, setSamples] = useState<number[][]>([]);
  return <><FaceSamples samples={samples} onSamples={setSamples} fullscreen={fullscreen} /><button onClick={() => setSamples([])}>Refazer</button></>;
}
function read(direction: string, times = 2) {
  for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole('button', { name: `Ler ${direction}` }));
}

it('exige frente primeiro e duas leituras consecutivas por direção', () => {
  render(<Harness />);
  read('left');
  expect(screen.getByText('0 de 5 ângulos capturados')).toBeInTheDocument();
  read('front', 1);
  fireEvent.click(screen.getByRole('button', { name: 'Perder rosto' }));
  read('front', 1);
  expect(screen.getByText('0 de 5 ângulos capturados')).toBeInTheDocument();
  read('front', 1);
  expect(screen.getByText('1 de 5 ângulos capturados')).toBeInTheDocument();
});

it('guia a captura em tela cheia um movimento por vez', () => {
  render(<Harness fullscreen />);
  expect(screen.getByRole('status')).toHaveTextContent('Olhe de frente para a câmera.');
  expect(screen.queryByText('0 de 5 ângulos capturados')).not.toBeInTheDocument();
  read('front');
  expect(screen.getByRole('status')).toHaveTextContent('Vire o rosto para a esquerda.');
  read('right');
  expect(screen.getByRole('status')).toHaveTextContent('Vire o rosto para a esquerda.');
  read('left');
  expect(screen.getByRole('status')).toHaveTextContent('Vire o rosto para a direita.');
  read('right');
  expect(screen.getByRole('status')).toHaveTextContent('Olhe para cima.');
  expect(screen.getByRole('button', { name: 'Concluir com 3 ângulos' })).toBeVisible();
  read('up');
  expect(screen.getByRole('status')).toHaveTextContent('Olhe para baixo.');
  read('down');
  expect(screen.getByText('Rosto capturado em 5 ângulos.')).toBeVisible();
});

it('conclui a captura sozinho quando todos os ângulos ficam verdes', () => {
  render(<Harness />);
  read('front'); read('up'); read('down');
  expect(screen.queryByRole('button', { name: 'Concluir com 3 ângulos' })).toBeNull();
  read('left');
  expect(screen.queryByRole('button', { name: 'Concluir com 4 ângulos' })).toBeNull();
  read('right');
  expect(screen.getByText('Rosto capturado em 5 ângulos.')).toBeInTheDocument();
});

it('avisa que está salvando enquanto o cadastro é concluído', () => {
  render(<FaceSamples samples={Array.from({ length: 5 }, () => Array(128).fill(0))} onSamples={() => {}} expanded saving />);
  expect(screen.getByText('Salvando seu cadastro…')).toBeInTheDocument();
});

it('conclui com três e reinicia a captura ao refazer', () => {
  render(<Harness />);
  read('front'); read('left'); read('right');
  fireEvent.click(screen.getByRole('button', { name: 'Concluir com 3 ângulos' }));
  expect(screen.getByText('Rosto capturado em 3 ângulos.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Refazer' }));
  expect(screen.getByText('0 de 5 ângulos capturados')).toBeInTheDocument();
});
