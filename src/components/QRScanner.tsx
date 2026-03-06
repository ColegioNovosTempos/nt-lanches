import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { motion } from 'framer-motion';
import { Camera, CameraOff, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface QRScannerProps {
  onScan: (result: string) => void;
  onRawScan?: (result: string) => void;
  isActive: boolean;
}

const SCAN_COOLDOWN_MS = 3000;

export function QRScanner({ onScan, onRawScan, isActive }: QRScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastScanRef = useRef<string>('');
  const lastScanTimeRef = useRef<number>(0);

  const startScanning = async () => {
    if (!containerRef.current) return;

    try {
      const html5QrCode = new Html5Qrcode('qr-reader');
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 15,
          qrbox: { width: 300, height: 300 },
          aspectRatio: 1,
          disableFlip: false,
        },
        (decodedText) => {
          const now = Date.now();
          if (decodedText === lastScanRef.current && now - lastScanTimeRef.current < SCAN_COOLDOWN_MS) {
            return; // skip duplicate within cooldown
          }
          lastScanRef.current = decodedText;
          lastScanTimeRef.current = now;
          console.log('[QR-SCAN] ✅ Decoded:', decodedText);
          onRawScan?.(decodedText);
          onScan(decodedText);
        },
        (errorMessage) => {
          // Only log occasionally to avoid spam
          if (Math.random() < 0.01) {
            console.log('[QR-SCAN] ⏳ Scanning...', errorMessage);
          }
        }
      );

      setIsScanning(true);
      setError(null);
      console.log('[QR-SCAN] 📷 Scanner started successfully');
    } catch (err) {
      console.error('[QR-SCAN] ❌ Error starting scanner:', err);
      setError('Não foi possível acessar a câmera. Verifique as permissões.');
    }
  };

  const stopScanning = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
        setIsScanning(false);
      } catch (err) {
        console.error('Error stopping scanner:', err);
      }
    }
  };

  useEffect(() => {
    if (isActive && !isScanning) {
      startScanning();
    }

    return () => {
      stopScanning();
    };
  }, [isActive]);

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
            <Button onClick={startScanning} variant="outline" size="sm">
              Tentar novamente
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
