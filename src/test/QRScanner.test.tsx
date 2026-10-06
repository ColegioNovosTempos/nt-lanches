import { cleanup, render, waitFor, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QRScanner } from '@/components/QRScanner';

const camera = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), clear: vi.fn(), getCameras: vi.fn() }));
vi.mock('html5-qrcode', () => ({
  Html5Qrcode: class {
    static getCameras = camera.getCameras;
    isScanning = false;
    async start(...args: unknown[]) { await camera.start(...args); this.isScanning = true; }
    async stop() { await camera.stop(); this.isScanning = false; }
    clear = camera.clear;
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  camera.start.mockReset().mockResolvedValue(undefined);
  camera.stop.mockResolvedValue(undefined);
  camera.getCameras.mockReset().mockResolvedValue([]);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('MediaStream', class { getVideoTracks() { return []; } });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Camera compatibility', () => {
  it('uses a supported rear-camera constraint and a viewfinder that fits short video', async () => {
    render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(1));
    expect(camera.start.mock.calls[0][0]).toEqual({ facingMode: 'environment' });
    const config = camera.start.mock.calls[0][1];
    expect(config.qrbox(320, 160)).toEqual({ width: 128, height: 128 });
    expect(config.aspectRatio).toBeUndefined();
  });

  it('tries another available camera when the rear camera is unavailable', async () => {
    camera.start.mockRejectedValueOnce(new DOMException('Requested device not found', 'NotFoundError'));
    camera.getCameras.mockResolvedValue([{ id: 'front-camera', label: 'Front camera' }]);
    render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(2));
    expect(camera.start.mock.calls[1][0]).toBe('front-camera');
  });

  it('continues past an unavailable listed camera and falls back to front facing', async () => {
    camera.start.mockRejectedValueOnce(new DOMException('', 'NotFoundError'))
      .mockRejectedValueOnce(new DOMException('', 'NotFoundError'));
    camera.getCameras.mockResolvedValue([{ id: 'stale-id', label: 'Back camera' }]);
    render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(3));
    expect(camera.start.mock.calls[2][0]).toEqual({ facingMode: 'user' });
  });

  it('does not loop or enumerate cameras when permission is denied as a library string', async () => {
    camera.start.mockRejectedValue('NotAllowedError: Permission denied');
    render(<QRScanner isActive onScan={vi.fn()} />);
    expect(await screen.findByText(/permissão da câmera está bloqueada/)).toBeInTheDocument();
    expect(camera.start).toHaveBeenCalledTimes(1);
    expect(camera.getCameras).not.toHaveBeenCalled();
  });

  it('updates scan callbacks without reopening the camera and ignores callbacks after stopping', async () => {
    const oldCallback = vi.fn();
    const newCallback = vi.fn();
    const { rerender } = render(<QRScanner isActive onScan={oldCallback} />);
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(1));
    const decode = camera.start.mock.calls[0][2];
    rerender(<QRScanner isActive onScan={newCallback} />);
    decode('UNIVERSAL');
    expect(newCallback).toHaveBeenCalledWith('UNIVERSAL');
    expect(oldCallback).not.toHaveBeenCalled();
    expect(camera.start).toHaveBeenCalledTimes(1);
    rerender(<QRScanner isActive={false} onScan={newCallback} />);
    decode('OTHER');
    await waitFor(() => expect(camera.stop).toHaveBeenCalled());
    expect(newCallback).toHaveBeenCalledTimes(1);
  });

  it('shows a clear message if camera support is missing', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    render(<QRScanner isActive onScan={vi.fn()} />);
    expect(await screen.findByText(/Este navegador não permite abrir a câmera/)).toBeInTheDocument();
    expect(camera.start).not.toHaveBeenCalled();
  });
});