import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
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

function getCameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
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

export function QRScanner({ onScan, onRawScan, isActive }: QRScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastScanRef = useRef<string>('');
  const lastScanTimeRef = useRef<number>(0);
  const mountedRef = useRef(false);
  const activeRef = useRef(isActive);
  const operationRef = useRef<Promise<void>>(Promise.resolve());
  const generationRef = useRef(0);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);

  const clearRetry = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const disposeScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (!scanner) return;

    try {
      if (scanner.isScanning) await scanner.stop();
    } catch (stopError) {
      console.warn('[QR-SCAN] Camera stop failed:', stopError);
    }
    try {
      scanner.clear();
    } catch (clearError) {
      console.warn('[QR-SCAN] Camera cleanup failed:', clearError);
    }
  }, []);

  const enqueue = useCallback((operation: () => Promise<void>) => {
    operationRef.current = operationRef.current.then(operation, operation);
    return operationRef.current;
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

      const html5QrCode = new Html5Qrcode('qr-reader', false);
      scannerRef.current = html5QrCode;
      const qrSize = Math.max(180, Math.min(280, containerRef.current.clientWidth - 48));
      const config = { fps: 10, qrbox: { width: qrSize, height: qrSize }, aspectRatio: 1, disableFlip: false };

      try {
        try {
          await html5QrCode.start(
            { facingMode: { ideal: 'environment' } },
            config,
            (decodedText) => {
              if (!activeRef.current || generation !== generationRef.current) return;
              const now = Date.now();
              if (decodedText === lastScanRef.current && now - lastScanTimeRef.current < SCAN_COOLDOWN_MS) return;
              lastScanRef.current = decodedText;
              lastScanTimeRef.current = now;
              onRawScan?.(decodedText);
              onScan(decodedText);
            },
            () => undefined,
          );
        } catch (preferredCameraError) {
          if (!activeRef.current || generation !== generationRef.current) throw preferredCameraError;
          const cameras = await Html5Qrcode.getCameras();
          const fallbackCamera = cameras.at(-1);
          if (!fallbackCamera) throw preferredCameraError;
          await html5QrCode.start(fallbackCamera.id, config, (decodedText) => {
            if (!activeRef.current || generation !== generationRef.current) return;
            const now = Date.now();
            if (decodedText === lastScanRef.current && now - lastScanTimeRef.current < SCAN_COOLDOWN_MS) return;
            lastScanRef.current = decodedText;
            lastScanTimeRef.current = now;
            onRawScan?.(decodedText);
            onScan(decodedText);
          }, () => undefined);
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

        const name = cameraError instanceof DOMException ? cameraError.name : '';
        const canRetry = name !== 'NotAllowedError' && name !== 'SecurityError' && retryCountRef.current < MAX_AUTO_RETRIES;
        if (canRetry) {
          retryCountRef.current += 1;
          retryTimerRef.current = window.setTimeout(() => startScanning(), AUTO_RETRY_DELAY_MS);
        }
      }
    });
  }, [clearRetry, disposeScanner, enqueue, onRawScan, onScan]);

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
            <Button onClick={() => startScanning(true)} variant="outline" size="sm">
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
