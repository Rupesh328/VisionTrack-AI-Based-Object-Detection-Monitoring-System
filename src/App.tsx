import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import {
  DEFAULT_HISTORY_SESSIONS,
  DEFAULT_SETTINGS,
  SAMPLE_SCENES,
} from './data/presets';
import {
  DetectionItem,
  DetectionMode,
  HistorySession,
  ImageScene,
  NavRoute,
  VisionSettings,
} from './types/vision';
import {
  getModelShortName,
  getModelStatus,
  loadLocalDetector,
  ModelStatusSnapshot,
  subscribeModelStatus,
} from './utils/localDetector';
import { DetectionAnalyticsView } from './views/DetectionAnalyticsView';
import { DetectionHistoryView } from './views/DetectionHistoryView';
import { HomeDashboardView } from './views/HomeDashboardView';
import { ImageDetectionView } from './views/ImageDetectionView';
import { LiveCameraDetectionView } from './views/LiveCameraDetectionView';
import { SettingsView } from './views/SettingsView';
import { VideoDetectionView } from './views/VideoDetectionView';

const SETTINGS_STORAGE_KEY = 'visiontrack_settings_v1';
const HISTORY_STORAGE_KEY = 'visiontrack_history_v1';

function formatTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export default function App() {
  const [route, setRoute] = useState<NavRoute>('home');

  const [settings, setSettings] = useState<VisionSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });

  const [sessions, setSessions] = useState<HistorySession[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_HISTORY_SESSIONS;
  });

  const [scenes, setScenes] = useState<Record<string, ImageScene>>(SAMPLE_SCENES);
  const [activeSceneKey, setActiveSceneKey] = useState<string>('street');
  const [threshold, setThreshold] = useState<number>(settings.defaultConfidence);
  const [modelStatus, setModelStatus] = useState<ModelStatusSnapshot>(() => getModelStatus());

  const imageUploadRef = useRef<HTMLInputElement | null>(null);
  const videoUploadRef = useRef<HTMLInputElement | null>(null);

  // Subscribe to real TensorFlow.js COCO-SSD model status and warm up weights locally
  useEffect(() => {
    const unsub = subscribeModelStatus(setModelStatus);
    loadLocalDetector(settings.modelWeights, settings.executionDevice).catch(() => {
      // Status listener captures any load error cleanly
    });
    return unsub;
  }, [settings.modelWeights, settings.executionDevice]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      const compact = sessions.map((s) => ({ ...s, customImageSrc: undefined }));
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage errors
    }
  }, [sessions]);

  const logSession = useCallback(
    (entry: {
      file: string;
      mode: DetectionMode;
      objects: number;
      conf: string;
      sceneKey?: string;
    }) => {
      setSessions((prev) => {
        const nextNum = 42 + Math.max(1, prev.length - DEFAULT_HISTORY_SESSIONS.length + 1);
        const id = `VT-${String(nextNum).padStart(3, '0')}`;
        const newSession: HistorySession = {
          id,
          file: entry.file,
          mode: entry.mode,
          model: getModelShortName(settings.modelWeights),
          objects: entry.objects,
          conf: entry.conf,
          time: formatTimestamp(new Date()),
          sceneKey: entry.sceneKey,
        };
        return [newSession, ...prev];
      });
    },
    [settings.modelWeights]
  );

  const handleUpdateSceneDetections = useCallback(
    (sceneId: string, detections: DetectionItem[], latency: string, dimensions: string) => {
      setScenes((prev) => {
        const existing = prev[sceneId];
        if (!existing) return prev;
        return {
          ...prev,
          [sceneId]: {
            ...existing,
            detections,
            latency,
            dimensions,
          },
        };
      });
    },
    []
  );

  const handleAddCustomScene = (scene: ImageScene) => {
    setScenes((prev) => ({ ...prev, [scene.id]: scene }));
    setActiveSceneKey(scene.id);

    const visible = scene.detections.filter((d) => d.conf >= threshold);
    const avg =
      visible.length > 0
        ? (visible.reduce((acc, d) => acc + d.conf, 0) / visible.length).toFixed(2)
        : '0.00';

    if (settings.autoSaveOutputs) {
      logSession({
        file: scene.filename,
        mode: 'Image',
        objects: visible.length,
        conf: avg,
        sceneKey: scene.id,
      });
    }
  };

  const handleInspectSession = (session: HistorySession) => {
    if (session.mode === 'Image') {
      if (session.sceneKey && scenes[session.sceneKey]) {
        setActiveSceneKey(session.sceneKey);
      } else if (session.file.includes('warehouse')) {
        setActiveSceneKey('warehouse');
      } else {
        setActiveSceneKey('street');
      }
      setRoute('image');
    } else if (session.mode === 'Video') {
      setRoute('video');
    } else {
      setRoute('live');
    }
  };

  const handleSaveSettings = (next: VisionSettings) => {
    setSettings(next);
    setThreshold(next.defaultConfidence);
  };

  const handleClearCache = () => {
    setScenes(SAMPLE_SCENES);
    setActiveSceneKey('street');
    setSessions(DEFAULT_HISTORY_SESSIONS);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const headerMeta: Record<NavRoute, { title: string; chip: string }> = {
    home: { title: 'Home Dashboard', chip: 'TensorFlow.js • COCO-SSD Local' },
    image: { title: 'Image Detection', chip: 'JPG / JPEG / PNG' },
    video: { title: 'Video Detection', chip: 'MP4 / AVI / MOV' },
    live: { title: 'Live Camera Detection', chip: 'Real-Time WebRTC Stream' },
    analytics: { title: 'Detection Analytics', chip: 'COCO 80-Class Telemetry' },
    history: {
      title: 'Detection History',
      chip: `${36 + sessions.length} Sessions Logged`,
    },
    settings: { title: 'Settings', chip: 'Inference & Storage Configuration' },
  };

  const renderHeaderAction = () => {
    if (route === 'image') {
      return (
        <button
          type="button"
          onClick={() => imageUploadRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            upload_file
          </span>
          <span className="font-label text-label-md">New Detection</span>
        </button>
      );
    }
    if (route === 'video') {
      return (
        <button
          type="button"
          onClick={() => videoUploadRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            upload_file
          </span>
          <span className="font-label text-label-md">New Detection</span>
        </button>
      );
    }
    return undefined;
  };

  return (
    <AppShell
      activeRoute={route}
      onNavigate={setRoute}
      pageTitle={headerMeta[route].title}
      headerChip={headerMeta[route].chip}
      activeConfidence={threshold}
      settings={settings}
      modelStatus={modelStatus}
      headerAction={renderHeaderAction()}
    >
      {route === 'home' && (
        <HomeDashboardView
          sessions={sessions}
          onNavigate={setRoute}
          onInspectSession={handleInspectSession}
        />
      )}

      {route === 'image' && (
        <ImageDetectionView
          scenes={scenes}
          activeSceneKey={activeSceneKey}
          onSelectScene={setActiveSceneKey}
          onAddCustomScene={handleAddCustomScene}
          onUpdateSceneDetections={handleUpdateSceneDetections}
          threshold={threshold}
          onThresholdChange={setThreshold}
          settings={settings}
          uploadInputRef={imageUploadRef}
        />
      )}

      {route === 'video' && (
        <VideoDetectionView
          threshold={threshold}
          onThresholdChange={setThreshold}
          settings={settings}
          uploadInputRef={videoUploadRef}
          onLogSession={logSession}
        />
      )}

      {route === 'live' && (
        <LiveCameraDetectionView
          threshold={threshold}
          onThresholdChange={setThreshold}
          settings={settings}
          onLogSession={logSession}
        />
      )}

      {route === 'analytics' && <DetectionAnalyticsView sessions={sessions} />}

      {route === 'history' && (
        <DetectionHistoryView
          sessions={sessions}
          onInspectSession={handleInspectSession}
        />
      )}

      {route === 'settings' && (
        <SettingsView
          settings={settings}
          onSaveSettings={handleSaveSettings}
          onClearCache={handleClearCache}
        />
      )}
    </AppShell>
  );
}
