import { cleanup, fireEvent, render, waitFor, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QRScanner } from '@/components/QRScanner';

const camera = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), clear: vi.fn(), getCameras: vi.fn(), decoding: true }));
vi.mock('html5-qrcode', () => ({
  Html5QrcodeScannerState: { NOT_STARTED: 1, SCANNING: 2, PAUSED: 3 },
  Html5Qrcode: class {
    static getCameras = camera.getCameras;
    isScanning = false;
    state = 1;
    getState() { return this.state; }
    async start(...args: unknown[]) {
      await camera.start(...args);
      this.state = 2;
      this.isScanning = camera.decoding;
      const video = document.createElement('video');
      Object.defineProperty(video, 'readyState', { value: 4 });
      Object.defineProperty(video, 'paused', { value: false });
      document.getElementById('qr-reader')?.append(video);
    }
    async stop() { await camera.stop(); this.isScanning = false; this.state = 1; }
    clear = camera.clear;
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  camera.decoding = true;
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  camera.start.mockReset().mockResolvedValue(undefined);
  camera.stop.mockResolvedValue(undefined);
  camera.getCameras.mockReset().mockResolvedValue([]);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('MediaStream', class { getVideoTracks() { return []; } });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Camera compatibility', () => {
  it('shares the live QR video and clears it on shutdown without opening a second camera', async () => {
    const onVideo = vi.fn();
    const { rerender } = render(<QRScanner isActive onScan={vi.fn()} onVideo={onVideo} />);
    await waitFor(() => expect(onVideo).toHaveBeenCalledWith(expect.any(HTMLVideoElement)));
    expect(camera.start).toHaveBeenCalledTimes(1);
    onVideo.mockClear();
    rerender(<QRScanner isActive={false} onScan={vi.fn()} onVideo={onVideo} />);
    await waitFor(() => expect(onVideo).toHaveBeenCalledWith(null));
    expect(camera.start).toHaveBeenCalledTimes(1);
  });
  it('waits for the previous terminal camera to stop before opening another mount', async () => {
    let finishStop: (() => void) | undefined;
    camera.stop.mockImplementationOnce(() => new Promise<void>(resolve => { finishStop = resolve; }));
    const first = render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(document.querySelector('video')).toBeInTheDocument());
    first.unmount();
    render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(camera.stop).toHaveBeenCalledTimes(1));
    expect(camera.start).toHaveBeenCalledTimes(1);
    finishStop?.();
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(2));
    expect(document.querySelector('video')).toBeInTheDocument();
  });

  it('releases attached tracks even when the reader has already unmounted', async () => {
    const stopTrack = vi.fn();
    const stream = new MediaStream();
    Object.defineProperty(stream, 'getTracks', { value: () => [{ stop: stopTrack }] });
    const reader = render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(document.querySelector('video')).toBeInTheDocument());
    const video = document.querySelector('video');
    if (!video) throw new Error('Expected live camera video');
    video.srcObject = stream;
    reader.unmount();
    await waitFor(() => expect(stopTrack).toHaveBeenCalledTimes(1));
    expect(video.srcObject).toBeNull();
  });

  it('automatically retries a temporarily missing device', async () => {
    camera.start.mockRejectedValueOnce(new DOMException('', 'NotFoundError'))
      .mockRejectedValueOnce(new DOMException('', 'NotFoundError'))
      .mockRejectedValueOnce(new DOMException('', 'NotFoundError'));
    render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(4), { timeout: 3000 });
    await waitFor(() => expect(document.querySelector('video')).toBeInTheDocument());
  });

  it('reopens the camera with the retry button without submitting the surrounding form', async () => {
    camera.start.mockRejectedValueOnce('NotAllowedError: Permission denied');
    const submit = vi.fn(event => event.preventDefault());
    render(<form onSubmit={submit}><QRScanner isActive onScan={vi.fn()} /></form>);
    fireEvent.click(await screen.findByRole('button', { name: 'Reativar câmera' }));
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Reativar câmera' })).not.toBeInTheDocument());
    expect(document.querySelector('video')).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it('stops a camera whose library startup finished before decoding started', async () => {
    camera.decoding = false;
    const { rerender } = render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(document.querySelector('video')).toBeInTheDocument());
    rerender(<QRScanner isActive={false} onScan={vi.fn()} />);
    await waitFor(() => expect(camera.stop).toHaveBeenCalledTimes(1));
  });

  it('reads the entire camera image without a restricted scanning box', async () => {
    render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(1));
    expect(camera.start.mock.calls[0][0]).toEqual({ facingMode: 'environment' });
    const config = camera.start.mock.calls[0][1];
    expect(config.qrbox).toBeUndefined();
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

  it('lets the browser choose a camera when facing modes are not supported', async () => {
    camera.start.mockRejectedValueOnce(new DOMException('', 'NotFoundError'))
      .mockRejectedValueOnce(new DOMException('', 'NotFoundError'));
    render(<QRScanner isActive onScan={vi.fn()} />);
    await waitFor(() => expect(camera.start).toHaveBeenCalledTimes(3));
    expect(camera.start.mock.calls[2][1].videoConstraints).toEqual({ width: { ideal: 640 } });
    expect(camera.start.mock.calls.every(([, config]) => config.qrbox === undefined)).toBe(true);
    await waitFor(() => expect(document.querySelector('video')).toBeInTheDocument());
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