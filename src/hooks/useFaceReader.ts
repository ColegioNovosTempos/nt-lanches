import { useEffect, useRef, useState } from 'react';
import { FaceReadMiss, prepareFaceEngine, readFace } from '@/lib/faceEngine';

type Options = {
  /** Live video of the camera that the QR reader already opened. */
  video: HTMLVideoElement | null;
  active: boolean;
  interval?: number;
  onDescriptor: (descriptor: number[], signal: AbortSignal) => string | Promise<string>;
  onMiss?: (reason: FaceReadMiss) => void;
};

/**
 * Runs facial recognition on a video element owned by another component, so the QR reader
 * and the face reader share one camera instead of competing for it.
 */
export function useFaceReader({ video, active, interval = 400, onDescriptor, onMiss }: Options) {
  const [status, setStatus] = useState('');
  const callbacks = useRef({ onDescriptor, onMiss, interval });
  callbacks.current = { onDescriptor, onMiss, interval };

  useEffect(() => {
    if (!video || !active) {
      setStatus('');
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();

    async function inspect() {
      if (video.readyState < 2 || !video.videoWidth) return;
      const result = await readFace(video);
      if (cancelled) return;
      if ('message' in result) {
        callbacks.current.onMiss?.(result.reason);
        setStatus(result.reason === 'no-face' ? '' : result.message);
      } else {
        const message = await callbacks.current.onDescriptor(result.descriptor, controller.signal);
        if (!cancelled) setStatus(message);
      }
    }

    async function loop() {
      if (cancelled) return;
      try {
        await inspect();
      } catch {
        if (!cancelled) {
          callbacks.current.onMiss?.('no-face');
          setStatus('Reconhecimento facial indisponível agora. O QR Code continua funcionando.');
        }
      }
      if (!cancelled) timer = setTimeout(loop, callbacks.current.interval);
    }

    prepareFaceEngine().then(() => {
      if (!cancelled) void loop();
    }).catch(() => {
      if (!cancelled) setStatus('Não foi possível carregar o reconhecimento facial. O QR Code continua funcionando.');
    });

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [video, active]);

  return status;
}
