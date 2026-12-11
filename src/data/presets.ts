import { DetectionItem, HistorySession, ImageScene, VisionSettings } from '../types/vision';

export const STREET_IMAGE_URL = '/api/sample-image/street';

export const WAREHOUSE_IMAGE_URL = '/api/sample-image/warehouse';

export const WEBCAM_DESK_URL = '/api/sample-image/webcam';

export const SAMPLE_SCENES: Record<string, ImageScene> = {
  street: {
    id: 'street',
    label: 'Urban Intersection',
    filename: 'street_crosswalk_01.jpg',
    src: STREET_IMAGE_URL,
    alt: 'Daytime urban street intersection with pedestrians, sedans, cyclist, and traffic light',
    dimensions: '1280 × 720 px',
    latency: '28 ms',
    detections: [
      { label: 'person', conf: 0.94, box: [14, 38, 12, 44], px: '[179, 274, 154, 317]', tone: 'primary' },
      { label: 'person', conf: 0.91, box: [31, 41, 11, 41], px: '[397, 295, 141, 295]', tone: 'primary' },
      { label: 'car', conf: 0.89, box: [48, 46, 24, 26], px: '[614, 331, 307, 187]', tone: 'secondary' },
      { label: 'car', conf: 0.86, box: [73, 49, 21, 24], px: '[934, 353, 269, 173]', tone: 'secondary' },
      { label: 'bicycle', conf: 0.82, box: [60, 56, 13, 25], px: '[768, 403, 166, 180]', tone: 'secondary' },
      { label: 'traffic light', conf: 0.78, box: [43, 10, 6, 16], px: '[550, 72, 77, 115]', tone: 'tertiary' },
      { label: 'person', conf: 0.74, box: [62, 45, 9, 32], px: '[794, 324, 115, 230]', tone: 'primary' },
      { label: 'traffic light', conf: 0.42, box: [78, 14, 5, 14], px: '[998, 101, 64, 101]', tone: 'tertiary' },
    ],
  },
  warehouse: {
    id: 'warehouse',
    label: 'Warehouse Logistics',
    filename: 'warehouse_aisle_b.jpg',
    src: WAREHOUSE_IMAGE_URL,
    alt: 'Bright modern warehouse aisle with forklift, cardboard boxes, and workers',
    dimensions: '1280 × 720 px',
    latency: '31 ms',
    detections: [
      { label: 'person', conf: 0.93, box: [22, 36, 12, 46], px: '[282, 259, 154, 331]', tone: 'primary' },
      { label: 'forklift', conf: 0.9, box: [44, 39, 26, 38], px: '[563, 281, 333, 274]', tone: 'secondary' },
      { label: 'box', conf: 0.87, box: [10, 52, 14, 24], px: '[128, 374, 179, 173]', tone: 'tertiary' },
      { label: 'box', conf: 0.83, box: [74, 48, 18, 28], px: '[947, 346, 230, 202]', tone: 'tertiary' },
      { label: 'person', conf: 0.79, box: [68, 40, 10, 39], px: '[870, 288, 128, 281]', tone: 'primary' },
      { label: 'box', conf: 0.46, box: [81, 31, 12, 16], px: '[1037, 223, 154, 115]', tone: 'tertiary' },
    ],
  },
};

export const VIDEO_BASE_DETECTIONS: DetectionItem[] = [
  { label: 'person', conf: 0.94, box: [14, 38, 12, 44], px: '[179, 274, 154, 317]', tone: 'primary' },
  { label: 'person', conf: 0.91, box: [31, 41, 11, 41], px: '[397, 295, 141, 295]', tone: 'primary' },
  { label: 'car', conf: 0.89, box: [48, 46, 24, 26], px: '[614, 331, 307, 187]', tone: 'secondary' },
  { label: 'car', conf: 0.86, box: [73, 49, 21, 24], px: '[934, 353, 269, 173]', tone: 'secondary' },
  { label: 'bicycle', conf: 0.82, box: [60, 56, 13, 25], px: '[768, 403, 166, 180]', tone: 'secondary' },
  { label: 'traffic light', conf: 0.78, box: [43, 10, 6, 16], px: '[550, 72, 77, 115]', tone: 'tertiary' },
  { label: 'person', conf: 0.74, box: [62, 45, 9, 32], px: '[794, 324, 115, 230]', tone: 'primary' },
];

export const LIVE_BASE_DETECTIONS: DetectionItem[] = [
  { label: 'person', conf: 0.95, box: [32, 18, 34, 68], px: '[410, 130, 435, 490]', tone: 'primary' },
  { label: 'laptop', conf: 0.91, box: [36, 56, 26, 24], px: '[461, 403, 333, 173]', tone: 'secondary' },
  { label: 'tv', conf: 0.86, box: [65, 22, 24, 34], px: '[832, 158, 307, 245]', tone: 'secondary' },
  { label: 'cup', conf: 0.79, box: [24, 66, 8, 13], px: '[307, 475, 102, 94]', tone: 'tertiary' },
  { label: 'potted plant', conf: 0.68, box: [8, 42, 12, 28], px: '[102, 302, 154, 202]', tone: 'tertiary' },
];

export const DEFAULT_HISTORY_SESSIONS: HistorySession[] = [
  {
    id: 'VT-042',
    file: 'street_crosswalk_01.jpg',
    mode: 'Image',
    model: 'YOLOv8n',
    objects: 7,
    conf: '0.85',
    time: '2026-12-07 21:48:12',
    sceneKey: 'street',
  },
  {
    id: 'VT-041',
    file: 'highway_cam_north.mp4',
    mode: 'Video',
    model: 'YOLOv8n',
    objects: 342,
    conf: '0.82',
    time: '2026-12-07 20:15:04',
  },
  {
    id: 'VT-040',
    file: 'warehouse_aisle_b.jpg',
    mode: 'Image',
    model: 'YOLOv8n',
    objects: 5,
    conf: '0.88',
    time: '2026-12-07 18:32:49',
    sceneKey: 'warehouse',
  },
  {
    id: 'VT-039',
    file: 'webcam_device_0_stream',
    mode: 'Live',
    model: 'YOLOv8n',
    objects: 64,
    conf: '0.84',
    time: '2026-12-07 17:09:21',
  },
  {
    id: 'VT-038',
    file: 'parking_lot_east.mp4',
    mode: 'Video',
    model: 'YOLOv8s',
    objects: 219,
    conf: '0.87',
    time: '2026-12-07 15:44:10',
  },
  {
    id: 'VT-037',
    file: 'campus_gate_03.jpg',
    mode: 'Image',
    model: 'YOLOv8n',
    objects: 14,
    conf: '0.81',
    time: '2026-12-07 14:18:55',
    sceneKey: 'street',
  },
];

export const DASHBOARD_CLASS_DISTRIBUTION = [
  { label: 'person', count: 614, pctText: '41.4%', barWidth: '82%', colorClass: 'bg-primary' },
  { label: 'car', count: 418, pctText: '28.2%', barWidth: '58%', colorClass: 'bg-primary-container' },
  { label: 'traffic light', count: 164, pctText: '11.1%', barWidth: '26%', colorClass: 'bg-secondary' },
  { label: 'bicycle', count: 129, pctText: '8.7%', barWidth: '20%', colorClass: 'bg-secondary' },
  { label: 'truck', count: 92, pctText: '6.2%', barWidth: '14%', colorClass: 'bg-tertiary' },
];

export const DEFAULT_SETTINGS: VisionSettings = {
  modelWeights: 'yolov8n',
  executionDevice: 'auto',
  defaultConfidence: 0.5,
  nmsIouThreshold: 0.45,
  autoSaveOutputs: true,
  cleanTempOnExit: true,
};

export const TONE_STYLES = {
  primary: {
    border: 'border-primary',
    badge: 'bg-primary text-on-primary',
    bar: 'bg-primary',
    stroke: '#0037B0',
  },
  secondary: {
    border: 'border-secondary',
    badge: 'bg-secondary text-on-secondary',
    bar: 'bg-secondary',
    stroke: '#006C4A',
  },
  tertiary: {
    border: 'border-tertiary',
    badge: 'bg-tertiary text-on-tertiary',
    bar: 'bg-tertiary',
    stroke: '#7F2500',
  },
} as const;
