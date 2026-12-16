import type { FacePose } from '@/lib/faceEngine';

/** Directions as the person sees them in the mirrored camera preview. */
export type PoseTarget = 'front' | 'left' | 'right' | 'up' | 'down';

export const REQUIRED_POSES: PoseTarget[] = ['front', 'left', 'right'];
export const ALL_POSES: PoseTarget[] = ['front', 'left', 'right', 'up', 'down'];

const FRONT_YAW = 0.2;
const SIDE_YAW = 0.32;
const MAX_YAW = 1.15;
const PITCH_DELTA = 0.055;
const PITCH_MAX_YAW = 0.3;

/**
 * Classifies the head pose into an enrollment angle. Up and down are measured against the
 * frontal capture, because the nose-to-chin ratio varies from person to person.
 * The preview is mirrored, so a nose toward the raw image's left edge is the person's right.
 */
export function classifyPose(pose: FacePose | null, frontPitch: number | null): PoseTarget | null {
  if (!pose || Math.abs(pose.yaw) > MAX_YAW) return null;
  if (frontPitch !== null && Math.abs(pose.yaw) < PITCH_MAX_YAW) {
    if (pose.pitch <= frontPitch - PITCH_DELTA) return 'up';
    if (pose.pitch >= frontPitch + PITCH_DELTA) return 'down';
  }
  if (Math.abs(pose.yaw) < FRONT_YAW) return 'front';
  if (pose.yaw <= -SIDE_YAW) return 'right';
  if (pose.yaw >= SIDE_YAW) return 'left';
  return null;
}

const labels: Record<PoseTarget, string> = {
  front: 'de frente',
  left: 'para a esquerda',
  right: 'para a direita',
  up: 'para cima',
  down: 'para baixo',
};

export function poseInstruction(captured: Partial<Record<PoseTarget, unknown>>) {
  if (!captured.front) return 'Olhe para a câmera com o rosto dentro do círculo.';
  const missing = ALL_POSES.filter(pose => !captured[pose]);
  if (!missing.length) return 'Todos os ângulos foram capturados.';
  const requiredMissing = missing.filter(pose => REQUIRED_POSES.includes(pose));
  const next = (requiredMissing.length ? requiredMissing : missing).map(pose => labels[pose]);
  const list = next.length > 1 ? `${next.slice(0, -1).join(', ')} e ${next[next.length - 1]}` : next[0];
  return `Gire a cabeça devagar em círculo. Falta virar ${list}.`;
}
