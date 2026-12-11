import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoundingBoxOverlay } from '../components/BoundingBoxOverlay';
import { ResilientMediaImage } from '../components/ResilientMediaImage';
import { WEBCAM_DESK_URL } from '../data/presets';
import { DetectionItem, VisionSettings } from '../types/vision';
import {
  detectObjectsFromImageUrl,
  detectObjectsOnElement,
  getModelShortName,
} from '../utils/localDetector';
import { exportAnnotatedImage } from '../utils/exportUtils';

interface LiveCameraDetectionViewProps {
  threshold: number;
  onThresholdChange: (val: number) => void;
  settings: VisionSettings;
  onLogSession: (entry: { file: string; mode: 'Live'; objects: number; conf: string }) => void;
}

export const LiveCameraDetectionView: React.FC<LiveCameraDetectionViewProps> = ({
  threshold,
  onThresholdChange,
  settings,
  onLogSession,
}) => {
  const [cameraSource, setCameraSource] = useState<'webrtc' | '0' | '1'>('webrtc');
  const [streamActive, setStreamActive] = useState(true);
  const [peakCount, setPeakCount] = useState(0);
  const [liveDetections, setLiveDetections] = useState<DetectionItem[]>([]);
  const [fpsText, setFpsText] = useState('Initializing model...');
  const [resolutionText, setResolutionText] = useState('1280 × 720');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const visibleDetections = useMemo(
    () => (streamActive ? liveDetections.filter((d) => d.conf >= threshold) : []),
    [streamActive, liveDetections, threshold]
  );

  const uniqueClassCount = useMemo(
    () => new Set(visibleDetections.map((d) => d.label)).size,
    [visibleDetections]
  );

  useEffect(() => {
    if (visibleDetections.length > peakCount) {
      setPeakCount(visibleDetections.length);
    }
  }, [visibleDetections.length, peakCount]);

  // Run real on-device TensorFlow.js detection on either live WebRTC webcam frames
  // (continuous requestAnimationFrame loop) or the local sample desk feed.
  useEffect(() => {
    let active = true;

    const stopMedia = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (!streamActive) {
      stopMedia();
      setFpsText('0.0 FPS • Standby');
      return () => stopMedia();
    }

    if (cameraSource !== 'webrtc') {
      stopMedia();
      setFpsText('Running local model...');
      detectObjectsFromImageUrl(WEBCAM_DESK_URL, settings, 0.1)
        .then((res) => {
          if (!active) return;
          setLiveDetections(res.detections);
          setResolutionText(`${res.width} × ${res.height}`);
          const fps = res.latencyMs > 0 ? Math.min(60, 1000 / res.latencyMs).toFixed(1) : '34.2';
          setFpsText(`${fps} FPS • ${res.latencyMs} ms`);
        })
        .catch((err: unknown) => {
          if (active) {
            setCameraError(err instanceof Error ? err.message : 'Local model inference failed.');
          }
        });
      return () => {
        active = false;
      };
    }

    const startRealWebcamDetection = async () => {
      try {
        setCameraError(null);
        setFpsText('Opening camera...');

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Browser camera API unavailable in this environment');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'environment' },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        mediaStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        let inFlight = false;
        const detectLoop = async () => {
          if (!active) return;
          const vid = videoRef.current;
          if (vid && vid.readyState >= 2 && vid.videoWidth > 0 && !inFlight) {
            inFlight = true;
            try {
              const res = await detectObjectsOnElement(vid, settings, 0.1);
              if (active) {
                setLiveDetections(res.detections);
                setResolutionText(`${res.width} × ${res.height}`);
                const fps = res.latencyMs > 0 ? Math.min(60, 1000 / res.latencyMs).toFixed(1) : '30.0';
                setFpsText(`${fps} FPS • ${res.latencyMs} ms`);
              }
            } catch (err: unknown) {
              if (active) {
                setCameraError(err instanceof Error ? err.message : 'Live detection failed.');
              }
            } finally {
              inFlight = false;
            }
          }
          if (active) {
            rafRef.current = requestAnimationFrame(detectLoop);
          }
        };

        rafRef.current = requestAnimationFrame(detectLoop);
      } catch (err: unknown) {
        if (!active) return;
        setCameraError(
          err instanceof Error
            ? `Live webcam unavailable (${err.message}). Switched to Sample Desk Feed running local TensorFlow.js detection.`
            : 'Live webcam unavailable. Switched to Sample Desk Feed running local TensorFlow.js detection.'
        );
        setCameraSource('0');
      }
    };

    startRealWebcamDetection();

    return () => {
      active = false;
      stopMedia();
    };
  }, [cameraSource, streamActive, settings]);

  const handleSaveSnapshot = async () => {
    const filename = `webcam_snapshot_${Date.now()}.png`;
    await exportAnnotatedImage(
      cameraSource === 'webrtc' ? videoRef.current : imgRef.current,
      cameraSource === 'webrtc' ? '' : WEBCAM_DESK_URL,
      filename,
      visibleDetections
    );
    const avg =
      visibleDetections.length > 0
        ? (visibleDetections.reduce((s, d) => s + d.conf, 0) / visibleDetections.length).toFixed(2)
        : '0.00';
    onLogSession({
      file: filename,
      mode: 'Live',
      objects: visibleDetections.length,
      conf: avg,
    });
    setSnapshotNotice(`Snapshot ${filename} exported and logged.`);
    setTimeout(() => setSnapshotNotice(null), 3500);
  };

  const modelLabel = getModelShortName(settings.modelWeights);

  return (
    <main className="flex-1 p-6 flex flex-col gap-5 max-w-7xl w-full mx-auto">
      {cameraError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded bg-error-container text-on-error-container border border-error"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              error
            </span>
            <span className="font-body text-body-md">{cameraError}</span>
          </div>
          <button
            type="button"
            onClick={() => setCameraError(null)}
            className="font-label text-label-md underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {snapshotNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-2.5 rounded bg-secondary-container text-on-secondary-container border border-secondary"
        >
          <span className="font-body text-body-sm">{snapshotNotice}</span>
          <button
            type="button"
            onClick={() => setSnapshotNotice(null)}
            className="font-label text-label-sm underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stream Controls Bar */}
      <section
        aria-label="Camera Stream Controls"
        className="bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-label text-label-md text-on-surface-variant">Camera Source:</span>
          <select
            aria-label="Camera input device"
            value={cameraSource}
            onChange={(e) => setCameraSource(e.target.value as 'webrtc' | '0' | '1')}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="webrtc">Live Browser Camera (Real-Time WebRTC)</option>
            <option value="0">Device 0 — Sample Desk Feed (Local Model)</option>
            <option value="1">Device 1 — Alternate Studio Feed</option>
          </select>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-label text-label-sm ${
              streamActive
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${streamActive ? 'bg-secondary' : 'bg-outline'}`}
              aria-hidden="true"
            />
            <span>{streamActive ? 'Stream Active' : 'Stream Stopped'}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={streamActive}
            onClick={() => setStreamActive(true)}
            className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded transition-colors duration-state-change whitespace-nowrap shrink-0 ${
              streamActive
                ? 'bg-surface-container-high text-on-surface-variant cursor-not-allowed'
                : 'bg-primary text-on-primary hover:bg-primary-container'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              play_circle
            </span>
            <span className="font-label text-label-md">Start Camera Stream</span>
          </button>

          <button
            type="button"
            disabled={!streamActive}
            onClick={() => setStreamActive(false)}
            className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded transition-colors duration-state-change whitespace-nowrap shrink-0 ${
              streamActive
                ? 'bg-error text-on-error hover:opacity-90'
                : 'bg-surface-container-high text-on-surface-variant cursor-not-allowed'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              stop_circle
            </span>
            <span className="font-label text-label-md">Stop Camera Stream</span>
          </button>

          <button
            type="button"
            onClick={handleSaveSnapshot}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              photo_camera
            </span>
            <span className="font-label text-label-md">Save Snapshot</span>
          </button>
        </div>
      </section>

      {/* Split Workbench: Live Feed (7 cols) + Real-Time Inspector (5 cols) */}
      <section aria-label="Live Detection Workbench" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-col gap-3">
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-title text-title-md text-on-surface">
                {cameraSource === 'webrtc'
                  ? 'Live Browser Camera — Real-Time Feed'
                  : cameraSource === '1'
                    ? 'Device 1 — Studio Feed'
                    : 'Device 0 — Sample Desk Feed'}
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-sm tabular-nums">
                {resolutionText}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">
              {fpsText}
            </span>
          </header>

          <div className="w-full min-h-[300px] bg-surface-container-low border border-outline-variant rounded overflow-hidden flex items-center justify-center">
            <div className="relative inline-block max-w-full">
              {cameraSource === 'webrtc' ? (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="block max-w-full max-h-[500px] w-auto h-auto"
                />
              ) : (
                <ResilientMediaImage
                  imgRef={imgRef}
                  src={WEBCAM_DESK_URL}
                  alt="Live webcam feed showing a person at a desk with a laptop, mug, monitor, and plant"
                  className={`block max-w-full max-h-[500px] w-auto h-auto transition-opacity duration-state-change ${
                    streamActive ? 'opacity-100' : 'opacity-65'
                  }`}
                />
              )}
              <BoundingBoxOverlay detections={visibleDetections} />
            </div>
          </div>

          <footer className="flex items-center justify-between text-on-surface-variant pt-1">
            <span className="font-body text-body-sm">
              {streamActive
                ? `Real-time on-device ${modelLabel} inference active`
                : 'Camera feed paused by user'}
            </span>
            <span className="font-mono text-mono-sm tabular-nums">Session #43</span>
          </footer>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-col gap-3">
            <label className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface">Confidence Threshold</span>
                <span className="font-mono text-mono-md text-primary tabular-nums">
                  {threshold.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.10"
                max="0.95"
                step="0.05"
                value={threshold}
                onChange={(e) => onThresholdChange(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-primary"
              />
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="font-mono text-mono-sm tabular-nums">0.10</span>
                <span className="font-mono text-mono-sm tabular-nums">0.95</span>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">In Frame</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {visibleDetections.length}
              </span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Classes</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {uniqueClassCount}
              </span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Peak Count</span>
              <span className="font-headline text-headline-lg text-secondary tabular-nums">
                {peakCount}
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto bg-surface-container-lowest border border-outline-variant rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-3.5 py-2 text-on-surface-variant">
                    <span className="font-label text-label-md">Class</span>
                  </th>
                  <th scope="col" className="px-3.5 py-2 text-on-surface-variant">
                    <span className="font-label text-label-md">Confidence</span>
                  </th>
                  <th scope="col" className="px-3.5 py-2 text-on-surface-variant">
                    <span className="font-label text-label-md">Status</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {visibleDetections.length > 0 ? (
                  visibleDetections.map((d, idx) => (
                    <tr key={`${d.label}-${idx}`} className="hover:bg-surface-container-low transition-colors duration-state-change">
                      <td className="px-3.5 py-2 text-on-surface">
                        <span className="font-body text-body-sm">{d.label}</span>
                      </td>
                      <td className="px-3.5 py-2 text-secondary tabular-nums">
                        <span className="font-mono text-mono-md">{d.conf.toFixed(2)}</span>
                      </td>
                      <td className="px-3.5 py-2 text-on-surface-variant">
                        <span className="font-mono text-mono-sm">Tracked</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-3.5 py-4 text-center font-body text-body-sm text-on-surface-variant">
                      {streamActive
                        ? 'No objects above current confidence threshold.'
                        : 'Camera stream stopped. Click Start Camera Stream to resume inference.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
};
