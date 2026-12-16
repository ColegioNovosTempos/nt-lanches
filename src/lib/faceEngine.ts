import detectorAsset from '@/assets/face-models/tiny_face_detector_model.bin.asset.json';
import landmarkAsset from '@/assets/face-models/face_landmark_68_tiny_model.bin.asset.json';
import recognitionAsset from '@/assets/face-models/face_recognition_model.bin.asset.json';
import detectorManifest from '@/assets/face-models/tiny_face_detector_model-weights_manifest.json';
import landmarkManifest from '@/assets/face-models/face_landmark_68_tiny_model-weights_manifest.json';
import recognitionManifest from '@/assets/face-models/face_recognition_model-weights_manifest.json';

let modelLoad: Promise<typeof import('@vladmandic/face-api')> | undefined;

async function loadModels() {
  const faceApi = await import('@vladmandic/face-api');
  async function load(net: { loadFromWeightMap: (weights: ReturnType<typeof faceApi.tf.io.decodeWeights>) => void }, url: string, manifest: { weights: unknown[] }[]) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Não foi possível carregar o modelo facial.');
    const bytes = await response.arrayBuffer();
    const specs = manifest.flatMap(group => group.weights) as Parameters<typeof faceApi.tf.io.decodeWeights>[1];
    net.loadFromWeightMap(faceApi.tf.io.decodeWeights(bytes, specs));
  }
  await Promise.all([
    load(faceApi.nets.tinyFaceDetector, detectorAsset.url, detectorManifest),
    load(faceApi.nets.faceLandmark68TinyNet, landmarkAsset.url, landmarkManifest),
    load(faceApi.nets.faceRecognitionNet, recognitionAsset.url, recognitionManifest),
  ]);
  return faceApi;
}

export function prepareFaceEngine() {
  modelLoad ??= loadModels().catch(error => {
    modelLoad = undefined;
    throw error;
  });
  return modelLoad;
}

export type FaceReadMiss = 'no-face' | 'multiple-faces' | 'too-small';

/**
 * Head pose estimated from the 68 facial landmarks, in raw (non-mirrored) image coordinates.
 * yaw: -1 (nose toward the image's left edge) … 0 (front) … 1 (nose toward the image's right edge).
 * pitch: nose height between the eye line and the chin; larger means the head is tilted down.
 */
export type FacePose = { yaw: number; pitch: number };

type Point = { x: number; y: number };

function average(points: Point[]): Point {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}

export function estimatePose(points: Point[]): FacePose | null {
  if (points.length < 68) return null;
  const leftEye = average(points.slice(36, 42));
  const rightEye = average(points.slice(42, 48));
  const nose = points[30];
  const chin = points[8];
  const eyeSpan = rightEye.x - leftEye.x;
  const eyeLine = (leftEye.y + rightEye.y) / 2;
  const faceHeight = chin.y - eyeLine;
  if (!(Math.abs(eyeSpan) > 1) || !(faceHeight > 1)) return null;
  const yaw = ((nose.x - leftEye.x) / eyeSpan - 0.5) * 2;
  const pitch = (nose.y - eyeLine) / faceHeight;
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return null;
  return { yaw: Math.max(-1.5, Math.min(1.5, yaw)), pitch };
}

export async function readFace(video: HTMLVideoElement): Promise<
  { descriptor: number[]; pose: FacePose | null } | { reason: FaceReadMiss; message: string }
> {
  const faceApi = await prepareFaceEngine();
  // A lower score threshold keeps faces that are turned to the side, like Face ID does.
  const options = new faceApi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 });
  const detections = await faceApi.detectAllFaces(video, options).withFaceLandmarks(true).withFaceDescriptors();

  if (!detections.length) return { reason: 'no-face', message: 'Posicione o rosto na câmera.' };
  // Ignore far-away faces in the background and keep the one closest to the camera.
  const largest = Math.max(...detections.map(item => item.detection.box.area));
  const near = detections.filter(item => item.detection.box.area >= largest * 0.45);
  if (near.length > 1) return { reason: 'multiple-faces', message: 'Aproxime uma pessoa por vez da câmera.' };
  const [{ detection, descriptor, landmarks }] = near;
  if (detection.box.width < video.videoWidth * 0.13 || detection.box.height < video.videoHeight * 0.18) {
    return { reason: 'too-small', message: 'Aproxime o rosto da câmera.' };
  }
  return { descriptor: Array.from(descriptor), pose: estimatePose(landmarks.positions) };
}
