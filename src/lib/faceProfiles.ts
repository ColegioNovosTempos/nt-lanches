const STORAGE_KEY = 'nt-lanches:face-api-1.7.15:profiles';
const DESCRIPTOR_SIZE = 128;
// Recognition compares the probe with every enrolled angle, so a slightly turned face
// still finds a close sample. Two consecutive matches are still required by the scanner.
const MAX_DISTANCE = 0.5;
const MIN_MARGIN = 0.05;
// Angled captures naturally differ more from the frontal one.
const MAX_ENROLLMENT_DISTANCE = 0.65;
/** Minimum angles to save: front, left and right. */
export const MIN_ENROLLMENT_SAMPLES = 3;
/** Maximum angles: front, left, right, up and down. */
export const MAX_ENROLLMENT_SAMPLES = 5;

export function hasEnoughSamples(samples: number[][]) {
  return samples.length >= MIN_ENROLLMENT_SAMPLES && samples.length <= MAX_ENROLLMENT_SAMPLES;
}

export type FaceProfiles = Record<string, number[][]>;
let cached: { raw: string; profiles: FaceProfiles } | undefined;

function isDescriptor(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === DESCRIPTOR_SIZE && value.every(Number.isFinite);
}

export function readFaceProfiles(): FaceProfiles {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  if (raw === cached?.raw) return cached.profiles;
  const stored: unknown = JSON.parse(raw);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    throw new Error('Não foi possível ler os cadastros faciais deste navegador.');
  }
  const profiles = Object.fromEntries(Object.entries(stored).filter(([, samples]) =>
    Array.isArray(samples) && hasEnoughSamples(samples) && samples.every(isDescriptor),
  ));
  cached = { raw, profiles };
  return profiles;
}

export function saveFaceProfile(employeeId: string, samples: number[][]) {
  if (!hasEnoughSamples(samples) || !samples.every(isDescriptor)) {
    throw new Error('As amostras faciais estão incompletas.');
  }
  if (!samples.slice(1).every(sample => isEnrollmentSampleConsistent(sample, samples[0]))) {
    throw new Error('As amostras ficaram muito diferentes. Refaça as capturas girando a cabeça devagar.');
  }
  const profiles = readFaceProfiles();
  for (const [id, reference] of Object.entries(profiles)) {
    if (id !== employeeId && samples.some(sample => reference.some(other => faceDistance(sample, other) <= MAX_DISTANCE))) {
      throw new Error('Este rosto se parece com outro cadastro deste terminal. Confira a matrícula e tente novamente.');
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...profiles, [employeeId]: samples }));
}

export function removeFaceProfile(employeeId: string) {
  const profiles = readFaceProfiles();
  const updated = { ...profiles };
  delete updated[employeeId];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

export function removeAllFaceProfiles() {
  localStorage.removeItem(STORAGE_KEY);
}

export function faceDistance(first: number[], second: number[]) {
  return Math.sqrt(first.reduce((sum, value, index) => sum + (value - second[index]) ** 2, 0));
}

export function isEnrollmentSampleConsistent(sample: number[], reference: number[]) {
  return faceDistance(sample, reference) <= MAX_ENROLLMENT_DISTANCE;
}

export function findFaceMatch(descriptor: number[], profiles: FaceProfiles): string | null {
  if (!isDescriptor(descriptor)) return null;
  let closestId: string | null = null;
  let closest = Infinity;
  let runnerUp = Infinity;

  for (const [id, samples] of Object.entries(profiles)) {
    const score = Math.min(...samples.map(sample => faceDistance(descriptor, sample)));
    if (score < closest) {
      runnerUp = closest;
      closest = score;
      closestId = id;
    } else {
      runnerUp = Math.min(score, runnerUp);
    }
  }

  return closest <= MAX_DISTANCE && runnerUp - closest >= MIN_MARGIN ? closestId : null;
}
