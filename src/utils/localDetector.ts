import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import { DetectionItem, DetectionTone, VisionSettings } from '../types/vision';

export type ModelEngineStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ModelStatusSnapshot {
  status: ModelEngineStatus;
  backend: string;
  base: cocoSsd.ObjectDetectionBaseModel;
  error?: string;
}

const PRIMARY_CLASSES = new Set(['person']);
const SECONDARY_CLASSES = new Set([
  'bicycle',
  'car',
  'motorcycle',
  'airplane',
  'bus',
  'train',
  'truck',
  'boat',
  'laptop',
  'tv',
  'keyboard',
  'mouse',
  'cell phone',
  'remote',
]);

function mapTone(label: string): DetectionTone {
  const norm = label.trim().toLowerCase();
  if (PRIMARY_CLASSES.has(norm)) return 'primary';
  if (SECONDARY_CLASSES.has(norm)) return 'secondary';
  return 'tertiary';
}

export function mapVariantToCocoBase(
  variant: VisionSettings['modelWeights']
): cocoSsd.ObjectDetectionBaseModel {
  if (variant === 'yolov8m') return 'mobilenet_v2';
  if (variant === 'yolov8s') return 'mobilenet_v1';
  return 'lite_mobilenet_v2';
}

export function getModelShortName(variant: VisionSettings['modelWeights']): string {
  if (variant === 'yolov8m') return 'SSD-MobileNetV2';
  if (variant === 'yolov8s') return 'SSD-MobileNetV1';
  return 'SSD-LiteV2';
}

let loadedModel: cocoSsd.ObjectDetection | null = null;
let loadedBase: cocoSsd.ObjectDetectionBaseModel | null = null;
let loadingPromise: Promise<cocoSsd.ObjectDetection> | null = null;
let currentBackend = 'webgl';

type StatusListener = (snapshot: ModelStatusSnapshot) => void;
const listeners = new Set<StatusListener>();

let currentSnapshot: ModelStatusSnapshot = {
  status: 'idle',
  backend: 'webgl',
  base: 'lite_mobilenet_v2',
};

function emitStatus(next: ModelStatusSnapshot) {
  currentSnapshot = next;
  listeners.forEach((fn) => fn(next));
}

export function subscribeModelStatus(listener: StatusListener): () => void {
  listeners.add(listener);
  listener(currentSnapshot);
  return () => {
    listeners.delete(listener);
  };
}

export function getModelStatus(): ModelStatusSnapshot {
  return currentSnapshot;
}

async function configureBackend(device: VisionSettings['executionDevice']): Promise<string> {
  const desired = device === 'cpu' ? 'cpu' : 'webgl';
  try {
    if (tf.getBackend() !== desired) {
      const ok = await tf.setBackend(desired);
      if (!ok && desired !== 'cpu') {
        await tf.setBackend('cpu');
      }
    }
    await tf.ready();
    currentBackend = tf.getBackend() || 'cpu';
  } catch {
    await tf.setBackend('cpu');
    await tf.ready();
    currentBackend = tf.getBackend() || 'cpu';
  }
  return currentBackend;
}

export async function loadLocalDetector(
  variant: VisionSettings['modelWeights'],
  device: VisionSettings['executionDevice']
): Promise<cocoSsd.ObjectDetection> {
  const targetBase = mapVariantToCocoBase(variant);
  const backend = await configureBackend(device);

  if (loadedModel && loadedBase === targetBase) {
    emitStatus({ status: 'ready', backend, base: targetBase });
    return loadedModel;
  }

  if (loadingPromise && loadedBase === targetBase) {
    return loadingPromise;
  }

  loadedBase = targetBase;
  emitStatus({ status: 'loading', backend, base: targetBase });

  loadingPromise = cocoSsd
    .load({ base: targetBase })
    .then((model) => {
      loadedModel = model;
      emitStatus({ status: 'ready', backend: currentBackend, base: targetBase });
      return model;
    })
    .catch((err: unknown) => {
      loadedModel = null;
      loadedBase = null;
      const message = err instanceof Error ? err.message : 'Failed to load COCO-SSD model weights.';
      emitStatus({ status: 'error', backend: currentBackend, base: targetBase, error: message });
      throw err;
    })
    .finally(() => {
      loadingPromise = null;
    });

  return loadingPromise;
}

function computeIoU(a: [number, number, number, number], b: [number, number, number, number]): number {
  const [ax, ay, aw, ah] = a;
  const [bx, by, bw, bh] = b;
  const x1 = Math.max(ax, bx);
  const y1 = Math.max(ay, by);
  const x2 = Math.min(ax + aw, bx + bw);
  const y2 = Math.min(ay + ah, by + bh);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  if (inter <= 0) return 0;
  const union = aw * ah + bw * bh - inter;
  return union > 0 ? inter / union : 0;
}

function applyClassNms(items: DetectionItem[], iouThreshold: number): DetectionItem[] {
  const sorted = [...items].sort((a, b) => b.conf - a.conf);
  const kept: DetectionItem[] = [];
  for (const candidate of sorted) {
    const overlaps = kept.some(
      (existing) =>
        existing.label === candidate.label && computeIoU(existing.box, candidate.box) > iouThreshold
    );
    if (!overlaps) kept.push(candidate);
  }
  return kept;
}

export interface LocalDetectResult {
  detections: DetectionItem[];
  latencyMs: number;
  width: number;
  height: number;
}

export async function detectObjectsOnElement(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  settings: VisionSettings,
  minScore = 0.1
): Promise<LocalDetectResult> {
  const model = await loadLocalDetector(settings.modelWeights, settings.executionDevice);

  let width = 1280;
  let height = 720;
  if (source instanceof HTMLVideoElement) {
    width = source.videoWidth || source.clientWidth || 1280;
    height = source.videoHeight || source.clientHeight || 720;
  } else if (source instanceof HTMLImageElement) {
    width = source.naturalWidth || source.width || 1280;
    height = source.naturalHeight || source.height || 720;
  } else {
    width = source.width || 1280;
    height = source.height || 720;
  }

  if (width === 0 || height === 0) {
    return { detections: [], latencyMs: 0, width: 1280, height: 720 };
  }

  const t0 = performance.now();
  const predictions = await model.detect(source, 40, minScore);
  const latencyMs = Math.max(1, Math.round(performance.now() - t0));

  const mapped: DetectionItem[] = predictions.map((pred) => {
    const [rawX, rawY, rawW, rawH] = pred.bbox;
    const x = Math.max(0, rawX);
    const y = Math.max(0, rawY);
    const w = Math.max(1, Math.min(width - x, rawW));
    const h = Math.max(1, Math.min(height - y, rawH));

    const xPct = Number(((x / width) * 100).toFixed(1));
    const yPct = Number(((y / height) * 100).toFixed(1));
    const wPct = Number(((w / width) * 100).toFixed(1));
    const hPct = Number(((h / height) * 100).toFixed(1));

    const label = pred.class.trim().toLowerCase();
    return {
      label,
      conf: Number(pred.score.toFixed(2)),
      box: [xPct, yPct, wPct, hPct],
      px: `[${Math.round(x)}, ${Math.round(y)}, ${Math.round(w)}, ${Math.round(h)}]`,
      tone: mapTone(label),
    };
  });

  const filtered = applyClassNms(mapped, settings.nmsIouThreshold);
  return { detections: filtered, latencyMs, width, height };
}

export async function detectObjectsFromImageUrl(
  imageUrl: string,
  settings: VisionSettings,
  minScore = 0.1
): Promise<LocalDetectResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image for local neural network inference.'));
    el.src = imageUrl;
  });

  return detectObjectsOnElement(img, settings, minScore);
}
