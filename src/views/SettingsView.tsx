import React, { useState } from 'react';
import { VisionSettings } from '../types/vision';

interface SettingsViewProps {
  settings: VisionSettings;
  onSaveSettings: (next: VisionSettings) => void;
  onClearCache: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onClearCache,
}) => {
  const [draft, setDraft] = useState<VisionSettings>(settings);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = () => {
    onSaveSettings(draft);
    setSavedNotice('Configuration saved and applied across detection pipelines.');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleClear = () => {
    onClearCache();
    setSavedNotice('Temporary workspace cache cleared and custom session logs reset.');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <main className="flex-1 p-6 flex flex-col gap-6 max-w-4xl w-full mx-auto">
      {savedNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded bg-secondary-container text-on-secondary-container border border-secondary"
        >
          <span className="font-body text-body-md">{savedNotice}</span>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            className="font-label text-label-md underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Section 1: Neural Network Model & Hardware */}
      <section
        aria-label="Model and Hardware Configuration"
        className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4"
      >
        <header className="border-b border-outline-variant pb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">Local Object Detection Model &amp; Runtime</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Pretrained COCO-SSD neural network weights running directly in your browser via TensorFlow.js
            </p>
          </div>
          <span className="font-mono text-mono-sm bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-sm whitespace-nowrap shrink-0">
            {draft.modelWeights === 'yolov8m'
              ? 'coco-ssd/mobilenet_v2'
              : draft.modelWeights === 'yolov8s'
                ? 'coco-ssd/mobilenet_v1'
                : 'coco-ssd/lite_mobilenet_v2'}
          </span>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Pretrained Model Weights</span>
            <select
              value={draft.modelWeights}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  modelWeights: e.target.value as VisionSettings['modelWeights'],
                }))
              }
              className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            >
              <option value="yolov8n">SSD-Lite MobileNetV2 (Fastest Local Inference)</option>
              <option value="yolov8s">SSD MobileNetV1 (Balanced Speed &amp; Accuracy)</option>
              <option value="yolov8m">SSD MobileNetV2 (Higher Precision Weights)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Execution Device</span>
            <select
              value={draft.executionDevice}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  executionDevice: e.target.value as VisionSettings['executionDevice'],
                }))
              }
              className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            >
              <option value="auto">Auto (WebGL GPU if available, else CPU)</option>
              <option value="cpu">CPU Only (TensorFlow.js JS Backend)</option>
              <option value="cuda:0">WebGL GPU Acceleration</option>
            </select>
          </label>
        </div>
      </section>

      {/* Section 2: Inference Thresholds */}
      <section
        aria-label="Detection Thresholds"
        className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4"
      >
        <header className="border-b border-outline-variant pb-3">
          <h2 className="font-headline text-headline-md text-on-surface">Detection Thresholds</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Default confidence and Non-Maximum Suppression (NMS) parameters
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <label className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-surface">
                Default Confidence Threshold
              </span>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                {draft.defaultConfidence.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.10"
              max="0.95"
              step="0.05"
              value={draft.defaultConfidence}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, defaultConfidence: parseFloat(e.target.value) }))
              }
              className="w-full h-1.5 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-primary"
            />
          </label>

          <label className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-surface">NMS IoU Threshold</span>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                {draft.nmsIouThreshold.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.20"
              max="0.80"
              step="0.05"
              value={draft.nmsIouThreshold}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, nmsIouThreshold: parseFloat(e.target.value) }))
              }
              className="w-full h-1.5 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-primary"
            />
          </label>
        </div>
      </section>

      {/* Section 3: Storage & Cleanup */}
      <section
        aria-label="Storage and Temporary Files"
        className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4"
      >
        <header className="border-b border-outline-variant pb-3">
          <h2 className="font-headline text-headline-md text-on-surface">
            Output &amp; Temporary File Management
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Control local output persistence and automatic temp cleanup
          </p>
        </header>

        <div className="flex flex-col gap-3">
          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
            <div>
              <p className="font-label text-label-lg text-on-surface">Auto-save annotated outputs</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Store processed images and videos in outputs/ with session timestamps
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.autoSaveOutputs}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, autoSaveOutputs: e.target.checked }))
              }
              className="w-4 h-4 rounded border-outline-variant text-primary focus:ring-primary"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer border-t border-outline-variant pt-3">
            <div>
              <p className="font-label text-label-lg text-on-surface">
                Clean temporary upload frames on exit
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Automatically remove intermediate decoded frames after MP4 export
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.cleanTempOnExit}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, cleanTempOnExit: e.target.checked }))
              }
              className="w-4 h-4 rounded border-outline-variant text-primary focus:ring-primary"
            />
          </label>
        </div>

        <div className="pt-3 border-t border-outline-variant flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <span className="font-label text-label-lg">Save Configuration</span>
          </button>
        </div>
      </section>

      {/* Isolated Destructive Actions */}
      <section
        aria-label="Cache and Reset Actions"
        className="bg-surface-container-lowest border border-error rounded p-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <h2 className="font-title text-title-md text-error">Clear Temporary Workspace Cache</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Remove cached frames and reset session history logs without deleting model weights.
          </p>
        </div>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-error text-on-error hover:opacity-90 transition-colors duration-state-change whitespace-nowrap shrink-0"
        >
          <span className="font-label text-label-lg">Clear Cache</span>
        </button>
      </section>
    </main>
  );
};
