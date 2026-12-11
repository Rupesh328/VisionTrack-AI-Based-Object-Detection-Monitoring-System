export type DetectionTone = 'primary' | 'secondary' | 'tertiary';

export type NavRoute =
  | 'home'
  | 'image'
  | 'video'
  | 'live'
  | 'analytics'
  | 'history'
  | 'settings';

export type DetectionMode = 'Image' | 'Video' | 'Live';

export interface DetectionItem {
  label: string;
  conf: number;
  box: [number, number, number, number]; // [x%, y%, w%, h%]
  px: string;
  tone: DetectionTone;
}

export interface ImageScene {
  id: string;
  label: string;
  filename: string;
  src: string;
  alt: string;
  dimensions: string;
  latency: string;
  detections: DetectionItem[];
  isCustom?: boolean;
}

export interface HistorySession {
  id: string;
  file: string;
  mode: DetectionMode;
  model: string;
  objects: number;
  conf: string;
  time: string;
  sceneKey?: string;
  customImageSrc?: string;
  detections?: DetectionItem[];
}

export interface VisionSettings {
  modelWeights: 'yolov8n' | 'yolov8s' | 'yolov8m';
  executionDevice: 'auto' | 'cpu' | 'cuda:0';
  defaultConfidence: number;
  nmsIouThreshold: number;
  autoSaveOutputs: boolean;
  cleanTempOnExit: boolean;
}
