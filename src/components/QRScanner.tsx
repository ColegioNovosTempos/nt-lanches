import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import { motion } from 'framer-motion';
import { Camera, CameraOff, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface QRScannerProps {
  onScan: (result: string) => void;
  onRawScan?: (result: string) => void;
  isActive: boolean;
}

const SCAN_COOLDOWN_MS = 5000;
const AUTO_RETRY_DELAY_MS = 1500;
const MAX_AUTO_RETRIES = 2;
const VIDEO_START_TIMEOUT_MS = 8000;

// The camera hardware outlives React mounts (including unit changes).
let cameraOperation: Promise<void> = Promise.resolve();

async function waitForVideo(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.paused) return;
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('error', onError);
    };
    const onPlaying = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new DOMException('Video playback failed', 'NotReadableError')); };
    const timer = window.setTimeout(onError, VIDEO_START_TIMEOUT_MS);
    video.addEventListener('playing', onPlaying, { once: true });
    video.addEventListener('error', onError, { once: true });
    video.muted = true;
    video.playsInline = true;
    video.play().catch(onError);
  });
}

function getCameraErrorMessage(error: unknown): string {
  const name = getCameraErrorName(error);
  const message = error instanceof Error ? error.message : String(error);

  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'A permissão da câmera está bloqueada. Libere o acesso no navegador e tente novamente.';
  }
  if (name === 'NotFoundError' || message.includes('Requested device not found')) {
    return 'Nenhuma câmera disponível foi encontrada neste aparelho.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'A câmera está sendo usada por outro aplicativo. Feche-o e reative a câmera.';
  }
  return 'A câmera foi interrompida. Toque em reativar para continuar.';
}

function getCameraErrorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) return String(error.name);
  const message = String(error);
  return ['NotAllowedError', 'SecurityError', 'NotFoundError', 'NotReadableError', 'AbortError', 'OverconstrainedError']
    .find(name => message.includes(name)) ?? '';
}

function isPermissionError(error: unknown): boolean {
  return ['NotAllowedError', 'SecurityError'].includes(getCameraErrorName(error));
}

export function QRScanner({ onScan, onRawScan, isActive }: QRScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const readerElementRef = useRef<HTMLDivElement | null>(null);
  const lastScanRef = useRef<string>('');
  const lastScanTimeRef = useRef<number>(0);
  const mountedRef = useRef(false);
  const activeRef = useRef(isActive);
  const generationRef = useRef(0);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const callbacksRef = useRef({ onScan, onRawScan });
  callbacksRef.current = { onScan, onRawScan };

  const clearRetry = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const disposeScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    // Keep access to detached video elements while asynchronous shutdown finishes.
    const videos = Array.from(readerElementRef.current?.querySelectorAll('video') ?? []);
    const streams = videos.map(video => video.srcObject).filter((stream): stream is MediaStream => stream instanceof MediaStream);
    if (scanner) {
      try {
        const state = scanner.getState();
        if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) {
          // The library can hang on stop when the browser has already removed all tracks.
          let timer: number | undefined;
          try {
            await Promise.race([
              scanner.stop(),
              new Promise<void>(resolve => { timer = window.setTimeout(resolve, 2000); }),
            ]);
          } finally {
            window.clearTimeout(timer);
          }
        }
      } catch (stopError) {
        console.warn('[QR-SCAN] Camera stop failed:', stopError);
      }
    }
    // Failed startup can leave a live stream even though isScanning is false.
    streams.forEach(stream => stream.getTracks().forEach(track => track.stop()));
    videos.forEach(video => { video.pause(); video.srcObject = null; });
    try {
      scanner?.clear();
    } catch (clearError) {
      console.warn('[QR-SCAN] Camera cleanup failed:', clearError);
    }
  }, []);

  const enqueue = useCallback((operation: () => Promise<void>) => {
    cameraOperation = cameraOperation.then(operation, operation);
    return cameraOperation;
  }, []);

  const stopScanning = useCallback(() => {
    generationRef.current += 1;
    clearRetry();
    if (mountedRef.current) setIsScanning(false);
    return enqueue(disposeScanner);
  }, [clearRetry, disposeScanner, enqueue]);

  const startScanning = useCallback((manualRetry = false) => {
    if (manualRetry) retryCountRef.current = 0;
    clearRetry();
    const generation = generationRef.current + 1;
    generationRef.current = generation;

    return enqueue(async () => {
      await disposeScanner();
      if (!mountedRef.current || !activeRef.current || generation !== generationRef.current || !containerRef.current) return;
      readerElementRef.current = containerRef.current;
      setError(null);
      setIsScanning(false);
      const config = {
        fps: 10,
        qrbox: (width: number, height: number) => {
          const size = Math.max(50, Math.floor(Math.min(width, height, 350) * 0.8));
          return { width: size, height: size };
        },
        disableFlip: false,
      };
      const onDecoded = (decodedText: string) => {
        if (!mountedRef.current || !activeRef.current || generation !== generationRef.current) return;
        const now = Date.now();
        if (decodedText === lastScanRef.current && now - lastScanTimeRef.current < SCAN_COOLDOWN_MS) return;
        lastScanRef.current = decodedText;
        lastScanTimeRef.current = now;
        callbacksRef.current.onRawScan?.(decodedText);
        callbacksRef.current.onScan(decodedText);
      };
      const openCamera = async (camera: string | { facingMode: string } | null) => {
        await disposeScanner();
        if (!mountedRef.current || !activeRef.current || generation !== generationRef.current) return;
        const scanner = new Html5Qrcode('qr-reader', false);
        scannerRef.current = scanner;
        // Some mobile browsers reject facingMode/deviceId despite exposing a camera.
        // The final attempt lets the browser select any available video device.
        const cameraConfig = camera === null
          ? { ...config, videoConstraints: { width: { ideal: 640 } } }
          : config;
        await scanner.start(camera ?? { facingMode: 'environment' }, cameraConfig, onDecoded, () => undefined);
        if (!mountedRef.current || !activeRef.current || generation !== generationRef.current) return;
        const video = containerRef.current?.querySelector('video');
        if (!video) throw new DOMException('Camera video missing', 'NotReadableError');
        await waitForVideo(video);
      };

      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          setError('Este navegador não permite abrir a câmera. Abra o site em uma aba do Chrome ou Safari e permita o acesso à câmera.');
          return;
        }
        try {
          // html5-qrcode accepts a string or { exact }, NOT { ideal } here.
          await openCamera({ facingMode: 'environment' });
        } catch (preferredCameraError) {
          if (!activeRef.current || generation !== generationRef.current || isPermissionError(preferredCameraError)) throw preferredCameraError;
          await disposeScanner();
          const cameras = await Html5Qrcode.getCameras().catch(cameraError => {
            if (isPermissionError(cameraError)) throw cameraError;
            return [];
          });
          const rearCamera = cameras.find(camera => /back|rear|environment|traseira|trás/i.test(camera.label));
          const fallbackCameras: Array<string | { facingMode: string } | null> = [
            ...(rearCamera ? [rearCamera.id] : []),
            ...cameras.filter(camera => camera.id !== rearCamera?.id).map(camera => camera.id),
            { facingMode: 'user' },
            null,
          ];
          let lastError = preferredCameraError;
          for (const camera of fallbackCameras) {
            if (!mountedRef.current || !activeRef.current || generation !== generationRef.current) return;
            try {
              await openCamera(camera);
              lastError = null;
              break;
            } catch (fallbackError) {
              if (isPermissionError(fallbackError)) throw fallbackError;
              lastError = fallbackError;
            }
          }
          if (lastError) throw lastError;
        }

        if (!mountedRef.current || !activeRef.current || generation !== generationRef.current) {
          await disposeScanner();
          return;
        }
        retryCountRef.current = 0;
        setIsScanning(true);
        setError(null);

        const video = containerRef.current.querySelector('video');
        const stream = video?.srcObject instanceof MediaStream ? video.srcObject : null;
        stream?.getVideoTracks().forEach(track => {
          track.addEventListener('ended', () => {
            if (!mountedRef.current || !activeRef.current || generation !== generationRef.current) return;
            setIsScanning(false);
            setError('A câmera foi interrompida. Reativando...');
            startScanning();
          }, { once: true });
        });
      } catch (cameraError) {
        console.error('[QR-SCAN] Error starting camera:', cameraError);
        await disposeScanner();
        if (!mountedRef.current || !activeRef.current || generation !== generationRef.current) return;
        setIsScanning(false);
        setError(getCameraErrorMessage(cameraError));

        const name = getCameraErrorName(cameraError);
        const canRetry = ['NotFoundError', 'NotReadableError', 'AbortError'].includes(name) && retryCountRef.current < MAX_AUTO_RETRIES;
        if (canRetry) {
          retryCountRef.current += 1;
          retryTimerRef.current = window.setTimeout(() => startScanning(), AUTO_RETRY_DELAY_MS);
        }
      }
    });
  }, [clearRetry, disposeScanner, enqueue]);

  useEffect(() => {
    mountedRef.current = true;
    activeRef.current = isActive;
    if (isActive) startScanning();
    else stopScanning();
    return () => {
      activeRef.current = false;
      stopScanning();
    };
  }, [isActive, startScanning, stopScanning]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && activeRef.current) startScanning();
      else if (document.visibilityState === 'hidden') stopScanning();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopScanning();
    };
  }, [startScanning, stopScanning]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div 
        ref={containerRef}
        className="relative w-full max-w-sm aspect-square rounded-2xl overflow-hidden bg-secondary"
      >
        <div id="qr-reader" className="w-full h-full" />
        
        {!isScanning && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
            <motion.div
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="rounded-full bg-primary/10 p-6"
            >
              <Camera className="h-12 w-12 text-primary" />
            </motion.div>
            <p className="text-sm text-muted-foreground">Iniciando câmera...</p>
          </div>
        )}

        {isScanning && (
          <div className="absolute inset-0 pointer-events-none">
            <motion.div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64"
              initial={{ opacity: 0.5 }}
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            >
              <div className="absolute inset-0 border-2 border-primary rounded-lg" />
              <motion.div
                className="absolute left-0 right-0 h-0.5 bg-primary"
                animate={{ top: ['0%', '100%', '0%'] }}
                transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
              />
            </motion.div>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-destructive/10 p-4">
            <CameraOff className="h-12 w-12 text-destructive" />
            <p className="text-sm text-center text-destructive">{error}</p>
            <Button type="button" onClick={() => startScanning(true)} variant="outline" size="sm">
              Reativar câmera
            </Button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ScanLine className="h-4 w-4" />
        <span>Posicione o QR Code dentro da área de leitura</span>
      </div>
    </div>
  );
}
