import { useEffect, useRef, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FaceCamera } from '@/components/FaceCamera';
import type { FacePose } from '@/lib/faceEngine';
import { isEnrollmentSampleConsistent } from '@/lib/faceProfiles';
import { ALL_POSES, classifyPose, PoseTarget, poseInstruction, REQUIRED_POSES } from '@/lib/facePoses';

type Captured = Partial<Record<PoseTarget, number[]>>;

type Props = {
  samples: number[][];
  onSamples: (samples: number[][]) => void;
  expanded?: boolean;
  fullscreen?: boolean;
  onCameraEnabledChange?: (enabled: boolean) => void;
  /** The parent is already sending the captured angles, so the camera just reports it. */
  saving?: boolean;
};

const TICKS = 48;
const posePrompts: Record<PoseTarget, string> = {
  front: 'Olhe de frente para a câmera.',
  left: 'Vire o rosto para a esquerda.',
  right: 'Vire o rosto para a direita.',
  up: 'Olhe para cima.',
  down: 'Olhe para baixo.',
};

function nextPose(captured: Captured) {
  return ALL_POSES.find(pose => !captured[pose]);
}

/** Angle of each direction on the ring, in degrees, clockwise from the right side of the preview. */
const sectorCenter: Record<Exclude<PoseTarget, 'front'>, number> = { right: 0, down: 90, left: 180, up: 270 };

function tickPose(index: number): Exclude<PoseTarget, 'front'> {
  const angle = (index / TICKS) * 360;
  if (angle >= 315 || angle < 45) return 'right';
  if (angle < 135) return 'down';
  if (angle < 225) return 'left';
  return 'up';
}

function PoseRing({ captured, current }: { captured: Captured; current: PoseTarget | null }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute left-1/2 top-1/2 h-[92%] w-[92%] -translate-x-1/2 -translate-y-1/2">
      <ellipse cx="100" cy="100" rx="52" ry="66" fill="none" strokeWidth="2.5"
        className={captured.front ? 'stroke-green-400' : 'stroke-white/80'} />
      {Array.from({ length: TICKS }, (_, index) => {
        const pose = tickPose(index);
        const angle = (index / TICKS) * Math.PI * 2;
        const done = Boolean(captured[pose]);
        const active = !done && current === pose;
        const distance = Math.abs(((index / TICKS) * 360 - sectorCenter[pose] + 540) % 360 - 180);
        const length = 9 + Math.max(0, 6 - distance / 8);
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        return (
          <line key={index} x1={100 + cos * 78} y1={100 + sin * 84} x2={100 + cos * (78 + length)} y2={100 + sin * (84 + length)}
            strokeWidth="3" strokeLinecap="round"
            className={done ? 'stroke-green-400' : active ? 'stroke-yellow-300' : 'stroke-white/45'} />
        );
      })}
    </svg>
  );
}

function orderedSamples(captured: Captured) {
  return ALL_POSES.flatMap(pose => captured[pose] ? [captured[pose]] : []);
}

export function FaceSamples({ samples, onSamples, expanded = false, fullscreen = false, saving = false, onCameraEnabledChange }: Props) {
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [captured, setCaptured] = useState<Captured>({});
  const [current, setCurrent] = useState<PoseTarget | null>(null);
  const state = useRef({ captured: {} as Captured, frontPitch: null as number | null, candidate: null as PoseTarget | null });

  const finished = useRef(false);

  // "Refazer amostras" in the parent clears the samples: start a fresh capture.
  useEffect(() => {
    if (samples.length === 0 && finished.current) {
      finished.current = false;
      state.current = { captured: {}, frontPitch: null, candidate: null };
      setCaptured({});
      setCurrent(null);
      setCameraAttempt(attempt => attempt + 1);
    }
  }, [samples.length]);

  function restart() {
    finished.current = false;
    state.current = { captured: {}, frontPitch: null, candidate: null };
    setCaptured({});
    setCurrent(null);
    onSamples([]);
    setCameraAttempt(attempt => attempt + 1);
  }

  function finish(result: Captured) {
    finished.current = true;
    onSamples(orderedSamples(result));
  }

  function capture(descriptor: number[], _signal: AbortSignal, pose: FacePose | null) {
    const progress = state.current;
    const target = classifyPose(pose, progress.frontPitch);
    const next = nextPose(progress.captured);
    setCurrent(target);
    if (fullscreen && next && target !== next) {
      progress.candidate = null;
      return posePrompts[next];
    }
    if (!target) {
      progress.candidate = null;
      return progress.captured.front ? poseInstruction(progress.captured) : 'Olhe para a câmera com o rosto dentro do círculo.';
    }
    if (!progress.captured.front && target !== 'front') {
      progress.candidate = null;
      return 'Primeiro olhe de frente para a câmera.';
    }
    if (progress.captured[target]) {
      progress.candidate = null;
      return poseInstruction(progress.captured);
    }
    // Require the same angle in two consecutive frames so blurred, mid-movement frames are skipped.
    if (progress.candidate !== target) {
      progress.candidate = target;
      return target === 'front' ? 'Segure o rosto parado…' : 'Isso, segure um instante…';
    }
    progress.candidate = null;
    if (progress.captured.front && !isEnrollmentSampleConsistent(descriptor, progress.captured.front)) {
      return fullscreen && next
        ? `${posePrompts[next]} Vá mais devagar.`
        : 'Não deu para capturar esse ângulo. Melhore a luz e gire a cabeça um pouco menos.';
    }
    if (target === 'front' && pose) progress.frontPitch = pose.pitch;
    progress.captured = { ...progress.captured, [target]: descriptor };
    setCaptured(progress.captured);
    if (ALL_POSES.every(item => progress.captured[item])) {
      finish(progress.captured);
      return '';
    }
    const following = nextPose(progress.captured);
    if (fullscreen && following) return posePrompts[following];
    return poseInstruction(progress.captured);
  }

  const total = Object.keys(captured).length;
  const requiredDone = REQUIRED_POSES.every(pose => captured[pose]);
  const next = nextPose(captured);

  if (samples.length > 0 && !expanded) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium">
        <CheckCircle aria-hidden="true" className="h-4 w-4 text-green-600" />
        Rosto capturado em {samples.length} ângulos.
      </p>
    );
  }

  return (
    <>
      {!fullscreen && (
        <>
          <p className={expanded ? 'text-center text-base font-semibold sm:text-lg' : 'text-xs text-muted-foreground'}>
            Olhe para a câmera e gire o rosto aos poucos, para os lados, para cima e para baixo, até o anel ficar verde.
          </p>
          <p className="text-center text-sm text-muted-foreground">{total} de {ALL_POSES.length} ângulos capturados</p>
        </>
      )}
      <FaceCamera
        key={cameraAttempt}
        startAutomatically={expanded || fullscreen}
        expanded={expanded}
        fullscreen={fullscreen}
        onEnabledChange={onCameraEnabledChange}
        pauseMessage={samples.length > 0
          ? (saving ? 'Salvando seu cadastro…' : `Rosto capturado em ${samples.length} ângulos.`)
          : undefined}
        onDescriptor={capture}
        onMiss={() => { state.current.candidate = null; setCurrent(null); }}
        instruction={fullscreen && next ? posePrompts[next] : poseInstruction(captured)}
        scanInterval={250}
        overlay={<PoseRing captured={captured} current={fullscreen ? next ?? null : current} />}
      />
      <div className={fullscreen ? 'absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 flex justify-center' : 'flex flex-wrap gap-2'}>
        {requiredDone && samples.length === 0 && (
          <Button type="button" size="sm" variant={fullscreen ? 'secondary' : 'default'} onClick={() => finish(state.current.captured)}>
            Concluir com {total} ângulos
          </Button>
        )}
        {!fullscreen && total > 0 && samples.length === 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={restart}>Reiniciar capturas</Button>
        )}
      </div>
    </>
  );
}
