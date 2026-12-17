import { ReactNode, useEffect, useRef, useState } from 'react';
import { Camera, ScanFace } from 'lucide-react';
import { useIsPresent } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { FacePose, FaceReadMiss, prepareFaceEngine, readFace } from '@/lib/faceEngine';

let cameraQueue = Promise.resolve();

type Props = {
  startAutomatically?: boolean;
  pauseMessage?: string;
  onDescriptor: (descriptor: number[], signal: AbortSignal, pose: FacePose | null) => string | Promise<string>;
  onMiss?: (reason: FaceReadMiss) => void;
  instruction?: string;
  scanInterval?: number;
  /** Replaces the default face outline drawn over the camera image. */
  overlay?: ReactNode;
  expanded?: boolean;
  fullscreen?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
};

function cameraErrorName(error: unknown) {
  return error && typeof error === 'object' && 'name' in error ? String(error.name) : '';
}

function cameraError(error: unknown) {
  switch (cameraErrorName(error)) {
    case 'NotAllowedError':
    case 'SecurityError': return 'Permita o acesso à câmera no navegador e tente novamente.';
    case 'NotFoundError': return 'Nenhuma câmera foi encontrada neste dispositivo.';
    case 'NotReadableError':
    case 'AbortError': return 'A câmera está ocupada ou indisponível. Feche outros aplicativos e tente novamente.';
  }
  return 'Não foi possível abrir a câmera. Confira a conexão do dispositivo e tente novamente.';
}

async function requestCamera() {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 } },
    });
  } catch (error) {
    // Some mobile browsers reject otherwise valid optional constraints.
    if (!['OverconstrainedError', 'TypeError'].includes(cameraErrorName(error))) throw error;
    return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
  }
}

export function FaceCamera({ startAutomatically = false, pauseMessage, onDescriptor, onMiss, instruction, scanInterval = 350, overlay, expanded = false, fullscreen = false, onEnabledChange }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const resumeReading = useRef<(() => void) | null>(null);
  const options = useRef({ onDescriptor, onMiss, pauseMessage, scanInterval });
  options.current = { onDescriptor, onMiss, pauseMessage, scanInterval };
  const [enabled, setEnabled] = useState(startAutomatically);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('');
  const present = useIsPresent();
  const enlarged = expanded || enabled;

  useEffect(() => {
    onEnabledChange?.(enabled);
  }, [enabled, onEnabledChange]);

  useEffect(() => {
    const video = videoRef.current;
    if (!enabled || !present || !video) return;
    let cancelled = false;
    let inspecting = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();

    function stop() {
      clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (video.srcObject === stream) {
        video.pause();
        video.srcObject = null;
      }
    }

    function fail(message: string) {
      if (cancelled) return;
      stop();
      setReady(false);
      setEnabled(false);
      setStatus(message);
    }

    async function inspect() {
      if (cancelled || options.current.pauseMessage || video.readyState < 2) return;
      try {
        const result = await readFace(video);
        if (cancelled || options.current.pauseMessage) return;
        if ('message' in result) {
          options.current.onMiss?.(result.reason);
          setStatus(result.message);
        } else {
          const message = await options.current.onDescriptor(result.descriptor, controller.signal, result.pose);
          if (!cancelled && !options.current.pauseMessage) setStatus(message);
        }
      } catch {
        fail('Não foi possível processar a imagem. Tente abrir a câmera novamente.');
      }
    }

    async function loop() {
      if (cancelled || inspecting || options.current.pauseMessage) return;
      inspecting = true;
      await inspect();
      inspecting = false;
      if (!cancelled && !options.current.pauseMessage) timer = setTimeout(loop, options.current.scanInterval);
    }

    function resume() {
      clearTimeout(timer);
      void loop();
    }

    function handleEnded() {
      fail('O acesso à câmera foi interrompido. Abra a câmera novamente.');
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        fail('Para usar a câmera, abra o sistema em HTTPS ou em localhost.');
        return;
      }
      setStatus('Carregando o reconhecimento facial…');
      try {
        await prepareFaceEngine();
      } catch {
        fail('Não foi possível carregar o modelo facial. Recarregue a página e tente novamente.');
        return;
      }
      if (cancelled) return;
      setStatus('Aguardando acesso à câmera…');
      try {
        stream = await requestCamera();
        if (cancelled) {
          stop();
          return;
        }
        stream.getVideoTracks().forEach(track => track.addEventListener('ended', handleEnded));
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        resumeReading.current = resume;
        setReady(true);
        setStatus('');
        timer = setTimeout(loop, options.current.scanInterval);
      } catch (error) {
        fail(cameraError(error));
      }
    }

    const run = () => cancelled ? undefined : start();
    cameraQueue = cameraQueue.then(run, run);
    return () => {
      cancelled = true;
      controller.abort();
      resumeReading.current = null;
      stream?.getVideoTracks().forEach(track => track.removeEventListener('ended', handleEnded));
      stop();
    };
  }, [enabled, present]);

  useEffect(() => {
    if (!pauseMessage && ready) setStatus('');
  }, [pauseMessage, ready]);

  useEffect(() => {
    if (!pauseMessage) resumeReading.current?.();
  }, [pauseMessage]);

  function toggleCamera() {
    setStatus('');
    setReady(false);
    setEnabled(!enabled);
  }

  const prompt = (ready && pauseMessage) || status || instruction || 'Posicione o rosto na câmera.';
  const showToggle = !startAutomatically || !enabled;
  const videoSize = fullscreen ? 'h-full w-full object-cover object-center' : `${enlarged ? 'h-full w-full' : 'aspect-[4/3] max-h-72 w-full'} object-contain`;

  return (
    <div className={fullscreen ? 'absolute inset-0 bg-black' : `space-y-3 rounded-2xl border border-border bg-card ${enlarged ? 'p-2 sm:p-3' : 'p-4'}`}>
      {!fullscreen && (
        <p role="status" className={`min-h-5 text-center text-sm ${pauseMessage ? 'font-semibold text-success' : 'text-muted-foreground'}`}>
          {prompt}
        </p>
      )}
      <div className={fullscreen ? 'absolute inset-0 overflow-hidden' : `relative overflow-hidden rounded-xl bg-muted ${enlarged ? 'h-[60dvh] min-h-72' : ''}`}>
        <video
          ref={videoRef}
          muted
          playsInline
          className={`-scale-x-100 ${videoSize} ${ready ? '' : 'hidden'}`}
          aria-label="Imagem da câmera"
        />
        {ready ? (overlay ?? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[28%] inset-y-[14%] rounded-[40%] border-2 border-white/75" />
        )) : !fullscreen && (
          <div aria-hidden="true" className={`flex items-center justify-center ${enlarged ? 'h-full' : 'h-32'}`}>
            <ScanFace className="h-12 w-12 text-primary" />
          </div>
        )}
      </div>
      {(fullscreen || showToggle) && <div className={fullscreen ? 'absolute inset-x-4 top-[64%] z-10 mx-auto flex max-w-sm -translate-y-1/2 flex-col items-center gap-3 text-center' : undefined}>
        {fullscreen && (
          <p role="status" className="rounded-2xl bg-black/80 px-4 py-2 text-base font-semibold text-white sm:text-lg">
            {prompt}
          </p>
        )}
        {showToggle && (
          <Button type="button" variant={enabled ? 'outline' : 'default'} onClick={toggleCamera} className={fullscreen ? 'gap-2' : 'h-12 w-full gap-2 text-base sm:h-10 sm:text-sm'}>
            <Camera aria-hidden="true" className="h-4 w-4" />
            {enabled ? (ready ? 'Fechar câmera' : 'Abrindo câmera…') : 'Abrir câmera'}
          </Button>
        )}
      </div>}
    </div>
  );
}
