import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoundingBoxOverlay } from '../components/BoundingBoxOverlay';
import { ResilientMediaImage } from '../components/ResilientMediaImage';
import { SAMPLE_SCENES, TONE_STYLES } from '../data/presets';
import { DetectionTone, ImageScene, VisionSettings } from '../types/vision';
import { detectObjectsFromImageUrl, getModelShortName } from '../utils/localDetector';
import { exportAnnotatedImage, exportDetectionsCsv } from '../utils/exportUtils';

interface ImageDetectionViewProps {
  scenes: Record<string, ImageScene>;
  activeSceneKey: string;
  onSelectScene: (key: string) => void;
  onAddCustomScene: (scene: ImageScene) => void;
  onUpdateSceneDetections: (
    sceneId: string,
    detections: ImageScene['detections'],
    latency: string,
    dimensions: string
  ) => void;
  threshold: number;
  onThresholdChange: (val: number) => void;
  settings: VisionSettings;
  uploadInputRef: React.RefObject<HTMLInputElement | null>;
}

export const ImageDetectionView: React.FC<ImageDetectionViewProps> = ({
  scenes,
  activeSceneKey,
  onSelectScene,
  onAddCustomScene,
  onUpdateSceneDetections,
  threshold,
  onThresholdChange,
  settings,
  uploadInputRef,
}) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredRowIdx, setHoveredRowIdx] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const lastRunKeyRef = useRef<string>('');

  const activeScene = scenes[activeSceneKey] || SAMPLE_SCENES.street;

  // Automatically run real on-device TensorFlow.js COCO-SSD detection whenever
  // the active scene, model weights, execution device, or NMS threshold changes.
  useEffect(() => {
    const runSignature = `${activeScene.id}|${settings.modelWeights}|${settings.executionDevice}|${settings.nmsIouThreshold}`;
    if (lastRunKeyRef.current === runSignature) return;

    let cancelled = false;
    const runRealInference = async () => {
      setIsDetecting(true);
      setErrorMessage(null);
      try {
        const res = await detectObjectsFromImageUrl(activeScene.src, settings, 0.1);
        if (cancelled) return;
        lastRunKeyRef.current = runSignature;
        onUpdateSceneDetections(
          activeScene.id,
          res.detections,
          `${res.latencyMs} ms`,
          `${res.width} × ${res.height} px`
        );
      } catch (err: unknown) {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Local neural network inference failed.'
        );
      } finally {
        if (!cancelled) setIsDetecting(false);
      }
    };

    runRealInference();
    return () => {
      cancelled = true;
    };
  }, [
    activeScene.id,
    activeScene.src,
    settings,
    onUpdateSceneDetections,
  ]);

  const visibleDetections = useMemo(
    () => activeScene.detections.filter((d) => d.conf >= threshold),
    [activeScene.detections, threshold]
  );

  const classDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    const tones: Record<string, DetectionTone> = {};
    let confSum = 0;

    visibleDetections.forEach((d) => {
      counts[d.label] = (counts[d.label] || 0) + 1;
      tones[d.label] = d.tone;
      confSum += d.conf;
    });

    const uniqueClasses = Object.keys(counts);
    const avgScore = visibleDetections.length ? (confSum / visibleDetections.length).toFixed(2) : '0.00';

    return { counts, tones, uniqueClasses, avgScore };
  }, [visibleDetections]);

  const processUploadedFile = async (file: File) => {
    const valid = /\.(jpe?g|png|webp)$/i.test(file.name) || ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
    if (!valid) {
      setErrorMessage('Unsupported file format. Please upload a valid JPG, JPEG, PNG, or WebP image.');
      return;
    }

    setErrorMessage(null);
    setIsDetecting(true);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const result = await detectObjectsFromImageUrl(dataUrl, settings, 0.1);

      const sceneId = `custom_${Date.now()}`;
      lastRunKeyRef.current = `${sceneId}|${settings.modelWeights}|${settings.executionDevice}|${settings.nmsIouThreshold}`;

      const newScene: ImageScene = {
        id: sceneId,
        label: file.name,
        filename: file.name,
        src: dataUrl,
        alt: `Uploaded detection target ${file.name}`,
        dimensions: `${result.width} × ${result.height} px`,
        latency: `${result.latencyMs} ms`,
        detections: result.detections,
        isCustom: true,
      };

      onAddCustomScene(newScene);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Local object detection failed.';
      setErrorMessage(msg);
    } finally {
      setIsDetecting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    await processUploadedFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processUploadedFile(file);
    }
  };

  const handleManualRerun = async () => {
    setIsDetecting(true);
    setErrorMessage(null);
    try {
      const res = await detectObjectsFromImageUrl(activeScene.src, settings, 0.1);
      onUpdateSceneDetections(
        activeScene.id,
        res.detections,
        `${res.latencyMs} ms`,
        `${res.width} × ${res.height} px`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Inference failed.');
    } finally {
      setIsDetecting(false);
    }
  };

  return (
    <main className="flex-1 p-6 flex flex-col gap-5 max-w-7xl w-full mx-auto">
      <input
        ref={uploadInputRef}
        id="image-upload-input"
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        className="sr-only"
        onChange={handleFileChange}
      />

      {/* Validation / Inference Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded bg-error-container text-on-error-container border border-error"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              error
            </span>
            <span className="font-body text-body-md">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="font-label text-label-md underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sample Scene Switcher + Export Bar */}
      <section
        aria-label="Input Source and Export Controls"
        className="bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-label text-label-md text-on-surface-variant">Sample Scenes:</span>
          {Object.values(scenes).map((scene) => {
            const isActive = scene.id === activeScene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onSelectScene(scene.id)}
                className={`px-3 py-1.5 rounded border font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-primary bg-surface-variant text-primary'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {scene.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isDetecting}
            onClick={handleManualRerun}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span className="font-label text-label-md">Re-run Model</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportAnnotatedImage(imgRef.current, activeScene.src, activeScene.filename, visibleDetections)
            }
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span className="font-label text-label-md">Download Annotated Image</span>
          </button>
          <button
            type="button"
            onClick={() => exportDetectionsCsv(activeScene.filename, visibleDetections)}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              table_view
            </span>
            <span className="font-label text-label-md">Export CSV Summary</span>
          </button>
        </div>
      </section>

      {/* Split Workbench: Detection Canvas (7 cols) + Live Inspector (5 cols) */}
      <section aria-label="Detection Workbench" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Annotated Image Canvas */}
        <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-col gap-3">
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-title text-title-md text-on-surface truncate">
                {activeScene.filename}
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-sm tabular-nums whitespace-nowrap shrink-0">
                {activeScene.dimensions}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-secondary tabular-nums whitespace-nowrap shrink-0">
              {isDetecting ? `Running ${getModelShortName(settings.modelWeights)}...` : activeScene.latency}
            </span>
          </header>

          {/* Image + Bounding Box Overlay Stage (supports drag-and-drop) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative w-full min-h-[300px] bg-surface-container-low border rounded overflow-hidden flex items-center justify-center transition-colors ${
              isDragging ? 'border-primary ring-2 ring-primary' : 'border-outline-variant'
            }`}
          >
            <div className="relative inline-block max-w-full">
              <ResilientMediaImage
                imgRef={imgRef}
                src={activeScene.src}
                alt={activeScene.alt}
                className="block max-w-full max-h-[500px] w-auto h-auto"
              />
              {!isDetecting && (
                <BoundingBoxOverlay detections={visibleDetections} highlightedIndex={hoveredRowIdx} />
              )}
            </div>
            {isDetecting && (
              <div className="absolute inset-0 bg-inverse-surface/65 flex flex-col items-center justify-center gap-2 text-inverse-on-surface">
                <span className="material-symbols-outlined text-[28px] animate-spin" aria-hidden="true">
                  progress_activity
                </span>
                <span className="font-label text-label-lg">
                  Running Local Neural Network ({getModelShortName(settings.modelWeights)})...
                </span>
                <span className="font-mono text-mono-sm opacity-90">
                  On-device TensorFlow.js COCO 80-Class Inference
                </span>
              </div>
            )}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 pt-1 text-on-surface-variant">
            <span className="font-body text-body-sm">
              Showing {visibleDetections.length} detected objects at ≥ {threshold.toFixed(2)} confidence (drop any image to detect locally)
            </span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm">
                <span className="w-2.5 h-2.5 rounded-sm bg-primary inline-block" aria-hidden="true" />
                <span>person</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm">
                <span className="w-2.5 h-2.5 rounded-sm bg-secondary inline-block" aria-hidden="true" />
                <span>vehicle</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm">
                <span className="w-2.5 h-2.5 rounded-sm bg-tertiary inline-block" aria-hidden="true" />
                <span>object</span>
              </span>
            </div>
          </footer>
        </div>

        {/* Right: Threshold Controls, Counts & Bounding Box Table */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Confidence Threshold Control */}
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
                <span className="font-mono text-mono-sm tabular-nums">0.10 (Recall)</span>
                <span className="font-mono text-mono-sm tabular-nums">0.95 (Precision)</span>
              </div>
            </label>
          </div>

          {/* Live Object Count Summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Total Objects</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {visibleDetections.length}
              </span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Classes</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {classDistribution.uniqueClasses.length}
              </span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Avg. Score</span>
              <span className="font-headline text-headline-lg text-secondary tabular-nums">
                {classDistribution.avgScore}
              </span>
            </div>
          </div>

          {/* Class-Wise Object Counts */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-col gap-3">
            <h2 className="font-title text-title-md text-on-surface">Class-Wise Count</h2>
            <div className="flex flex-col gap-2.5">
              {classDistribution.uniqueClasses.length === 0 ? (
                <p className="font-body text-body-sm text-on-surface-variant">
                  No detections meet the current confidence threshold.
                </p>
              ) : (
                classDistribution.uniqueClasses.map((cls) => {
                  const count = classDistribution.counts[cls];
                  const pct = Math.round((count / visibleDetections.length) * 100);
                  const barClass = (TONE_STYLES[classDistribution.tones[cls]] || TONE_STYLES.primary).bar;
                  return (
                    <div key={cls} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="font-body text-body-sm text-on-surface">{cls}</span>
                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-surface-container-low rounded-sm overflow-hidden">
                        <div className={`h-full ${barClass} rounded-sm`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Detected Objects Table */}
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
                    <span className="font-label text-label-md">BBox (x, y, w, h)</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {visibleDetections.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3.5 py-4 text-center font-body text-body-sm text-on-surface-variant">
                      Lower the confidence threshold to inspect detected bounding boxes.
                    </td>
                  </tr>
                ) : (
                  visibleDetections.map((d, idx) => (
                    <tr
                      key={`${d.label}-${idx}`}
                      onMouseEnter={() => setHoveredRowIdx(idx)}
                      onMouseLeave={() => setHoveredRowIdx(null)}
                      className="hover:bg-surface-container-low transition-colors duration-state-change"
                    >
                      <td className="px-3.5 py-2 text-on-surface">
                        <span className="font-body text-body-sm">{d.label}</span>
                      </td>
                      <td className="px-3.5 py-2 text-secondary tabular-nums">
                        <span className="font-mono text-mono-md">{d.conf.toFixed(2)}</span>
                      </td>
                      <td className="px-3.5 py-2 text-on-surface-variant tabular-nums">
                        <span className="font-mono text-mono-sm">{d.px}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
};
