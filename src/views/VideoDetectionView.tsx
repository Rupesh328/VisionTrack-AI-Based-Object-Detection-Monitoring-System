import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoundingBoxOverlay } from '../components/BoundingBoxOverlay';
import { ResilientMediaImage } from '../components/ResilientMediaImage';
import { STREET_IMAGE_URL } from '../data/presets';
import { DetectionItem, VisionSettings } from '../types/vision';
import { detectObjectsFromImageUrl, detectObjectsOnElement } from '../utils/localDetector';
import { exportAnnotatedImage, exportDetectionsCsv } from '../utils/exportUtils';

interface VideoDetectionViewProps {
  threshold: number;
  onThresholdChange: (val: number) => void;
  settings: VisionSettings;
  uploadInputRef: React.RefObject<HTMLInputElement | null>;
  onLogSession: (entry: { file: string; mode: 'Video'; objects: number; conf: string }) => void;
}

export const VideoDetectionView: React.FC<VideoDetectionViewProps> = ({
  threshold,
  onThresholdChange,
  settings,
  uploadInputRef,
  onLogSession,
}) => {
  const [stride, setStride] = useState<'1' | '2' | '5'>('1');
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(142);
  const [totalFrames, setTotalFrames] = useState(480);
  const [videoFilename, setVideoFilename] = useState('highway_cam_north.mp4');
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);
  const [detections, setDetections] = useState<DetectionItem[]>([]);
  const [cumulativeCount, setCumulativeCount] = useState(342);
  const [isAnalyzingFrame, setIsAnalyzingFrame] = useState(false);
  const [videoDims, setVideoDims] = useState('1280 × 720 • 24 FPS');
  const [fpsInference, setFpsInference] = useState('32.4');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const previewImgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const tickCountRef = useRef(0);

  // Run real local TensorFlow.js detection on the default sample scene frame
  useEffect(() => {
    if (customVideoUrl) return;
    let cancelled = false;
    setIsAnalyzingFrame(true);
    detectObjectsFromImageUrl(STREET_IMAGE_URL, settings, 0.1)
      .then((res) => {
        if (cancelled) return;
        setDetections(res.detections);
        const fps = res.latencyMs > 0 ? Math.min(60, 1000 / res.latencyMs).toFixed(1) : '32.4';
        setFpsInference(fps);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Local video model failed to initialize.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsAnalyzingFrame(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customVideoUrl, settings]);

  const analyzeVideoElement = useCallback(
    async (videoEl: HTMLVideoElement, logIt = false, filename = videoFilename) => {
      if (videoEl.readyState < 2 || busyRef.current) return;
      busyRef.current = true;
      setIsAnalyzingFrame(true);
      try {
        const res = await detectObjectsOnElement(videoEl, settings, 0.1);
        setDetections(res.detections);
        const fps = res.latencyMs > 0 ? Math.min(60, 1000 / res.latencyMs).toFixed(1) : '30.0';
        setFpsInference(fps);
        setCumulativeCount((prev) => (logIt ? res.detections.length : prev + res.detections.length));

        if (logIt) {
          const avg =
            res.detections.length > 0
              ? (res.detections.reduce((s, d) => s + d.conf, 0) / res.detections.length).toFixed(2)
              : '0.00';
          onLogSession({
            file: filename,
            mode: 'Video',
            objects: res.detections.length,
            conf: avg,
          });
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Frame inference failed.');
      } finally {
        busyRef.current = false;
        setIsAnalyzingFrame(false);
      }
    },
    [settings, videoFilename, onLogSession]
  );

  // Real-time continuous frame-by-frame neural network loop for uploaded videos
  useEffect(() => {
    if (!playing || !customVideoUrl) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const strideNum = Number(stride);

    const loop = async () => {
      if (cancelled) return;
      const vid = videoElRef.current;
      tickCountRef.current += 1;
      if (vid && !vid.paused && !vid.ended && vid.readyState >= 2) {
        if (tickCountRef.current % strideNum === 0 && !busyRef.current) {
          await analyzeVideoElement(vid, false);
        }
      }
      if (!cancelled) {
        rafRef.current = requestAnimationFrame(loop);
      }
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [playing, customVideoUrl, stride, analyzeVideoElement]);

  // Scrubber playback for sample preview
  useEffect(() => {
    if (!playing || customVideoUrl) return;
    const step = Number(stride);
    const interval = setInterval(() => {
      setFrame((prev) => ((prev - 1 + step) % totalFrames) + 1);
    }, 120);
    return () => clearInterval(interval);
  }, [playing, stride, totalFrames, customVideoUrl]);

  useEffect(() => {
    return () => {
      if (customVideoUrl) {
        URL.revokeObjectURL(customVideoUrl);
      }
    };
  }, [customVideoUrl]);

  const visibleDetections = useMemo(
    () => detections.filter((d) => d.conf >= threshold),
    [detections, threshold]
  );

  const groupedClasses = useMemo(() => {
    const grouped: Record<string, { count: number; sum: number }> = {};
    visibleDetections.forEach((d) => {
      if (!grouped[d.label]) grouped[d.label] = { count: 0, sum: 0 };
      grouped[d.label].count += 1;
      grouped[d.label].sum += d.conf;
    });
    return grouped;
  }, [visibleDetections]);

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const valid = /\.(mp4|avi|mov|webm)$/i.test(file.name) || file.type.startsWith('video/');
    if (!valid) {
      setErrorMsg('Unsupported video format. Please upload an MP4, AVI, MOV, or WebM clip.');
      return;
    }
    setErrorMsg(null);
    if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    const url = URL.createObjectURL(file);
    setCustomVideoUrl(url);
    setVideoFilename(file.name);
    setPlaying(false);
    setFrame(1);
    setDetections([]);
    setCumulativeCount(0);
  };

  const togglePlay = () => {
    if (customVideoUrl && videoElRef.current) {
      if (videoElRef.current.paused) {
        videoElRef.current.play().catch(() => {});
        setPlaying(true);
      } else {
        videoElRef.current.pause();
        setPlaying(false);
      }
    } else {
      setPlaying((prev) => !prev);
    }
  };

  const handleScrub = (nextFrame: number) => {
    setFrame(nextFrame);
    if (customVideoUrl && videoElRef.current && videoElRef.current.duration) {
      videoElRef.current.currentTime = (nextFrame / totalFrames) * videoElRef.current.duration;
    }
  };

  const currentSec = (frame / 24).toFixed(1).padStart(4, '0');
  const totalSec = (totalFrames / 24).toFixed(1).padStart(4, '0');

  return (
    <main className="flex-1 p-6 flex flex-col gap-5 max-w-7xl w-full mx-auto">
      <input
        ref={uploadInputRef}
        id="video-upload-input"
        type="file"
        accept=".mp4,.avi,.mov,.webm"
        className="sr-only"
        onChange={handleVideoUpload}
      />

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded bg-error-container text-on-error-container border border-error"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              error
            </span>
            <span className="font-body text-body-md">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-label text-label-md underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Pipeline Toolbar */}
      <section
        aria-label="Video Processing Controls"
        className="bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-label text-label-md text-on-surface-variant">Frame Stride:</span>
          <select
            aria-label="Frame sampling stride"
            value={stride}
            onChange={(e) => setStride(e.target.value as '1' | '2' | '5')}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="1">Every Frame (1×)</option>
            <option value="2">Every 2nd Frame (2×)</option>
            <option value="5">Every 5th Frame (5×)</option>
          </select>
          <span className="font-mono text-mono-sm bg-secondary-container text-on-secondary-container px-2.5 py-1 rounded-sm tabular-nums">
            {customVideoUrl ? `Frame ${frame} / ${totalFrames} live TF.js` : `${totalFrames} / ${totalFrames} frames ready`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {customVideoUrl && (
            <button
              type="button"
              disabled={isAnalyzingFrame}
              onClick={() => videoElRef.current && analyzeVideoElement(videoElRef.current, false)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                center_focus_strong
              </span>
              <span className="font-label text-label-md">
                {isAnalyzingFrame ? 'Detecting...' : 'Detect Current Frame'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportAnnotatedImage(
                customVideoUrl ? videoElRef.current : previewImgRef.current,
                customVideoUrl ? '' : STREET_IMAGE_URL,
                videoFilename,
                visibleDetections
              )
            }
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span className="font-label text-label-md">Download Annotated Frame</span>
          </button>
          <button
            type="button"
            onClick={() => exportDetectionsCsv(videoFilename, visibleDetections)}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              table_view
            </span>
            <span className="font-label text-label-md">Export CSV Summary</span>
          </button>
        </div>
      </section>

      {/* Split Workbench: Video Player (7 cols) + Frame Telemetry (5 cols) */}
      <section aria-label="Video Detection Workbench" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-col gap-3">
          <header className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-title text-title-md text-on-surface truncate">{videoFilename}</span>
              <span className="font-mono text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-sm tabular-nums whitespace-nowrap shrink-0">
                {videoDims}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-secondary tabular-nums whitespace-nowrap shrink-0">
              {fpsInference} FPS Inference
            </span>
          </header>

          {/* Video Frame Stage */}
          <div className="w-full min-h-[300px] bg-surface-container-low border border-outline-variant rounded overflow-hidden flex items-center justify-center">
            <div className="relative inline-block max-w-full">
              {customVideoUrl ? (
                <video
                  ref={videoElRef}
                  src={customVideoUrl}
                  playsInline
                  className="block max-w-full max-h-[500px] w-auto h-auto"
                  onLoadedData={(e) => {
                    const vid = e.currentTarget;
                    const frames = Math.max(24, Math.round((vid.duration || 10) * 24));
                    setTotalFrames(frames);
                    setVideoDims(`${vid.videoWidth || 1280} × ${vid.videoHeight || 720} • 24 FPS`);
                    analyzeVideoElement(vid, true, videoFilename);
                  }}
                  onSeeked={(e) => {
                    analyzeVideoElement(e.currentTarget, false);
                  }}
                  onTimeUpdate={(e) => {
                    const vid = e.currentTarget;
                    if (vid.duration) {
                      setFrame(Math.max(1, Math.round((vid.currentTime / vid.duration) * totalFrames)));
                    }
                  }}
                  onEnded={() => setPlaying(false)}
                />
              ) : (
                <ResilientMediaImage
                  imgRef={previewImgRef}
                  src={STREET_IMAGE_URL}
                  alt="Processed video frame showing detected vehicles and pedestrians"
                  className="block max-w-full max-h-[500px] w-auto h-auto"
                />
              )}
              <BoundingBoxOverlay detections={visibleDetections} />
            </div>
          </div>

          {/* Frame Scrubber & Playback Controls */}
          <div className="bg-surface-container-low border border-outline-variant rounded p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label="Play or pause video"
                  className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {playing ? 'pause' : 'play_arrow'}
                  </span>
                </button>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                  Frame {frame} / {totalFrames}
                </span>
              </div>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                00:{currentSec} / 00:{totalSec}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max={totalFrames}
              value={frame}
              onChange={(e) => handleScrub(parseInt(e.target.value, 10))}
              aria-label="Video frame scrubber"
              className="w-full h-1.5 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-primary"
            />
          </div>
        </div>

        {/* Right Inspector */}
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
                <span className="font-mono text-mono-sm tabular-nums">0.10 (Recall)</span>
                <span className="font-mono text-mono-sm tabular-nums">0.95 (Precision)</span>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Frame Objects</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {visibleDetections.length}
              </span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Total Detections</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {cumulativeCount}
              </span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Avg. FPS</span>
              <span className="font-headline text-headline-lg text-secondary tabular-nums">
                {fpsInference}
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
                    <span className="font-label text-label-md">Frame Count</span>
                  </th>
                  <th scope="col" className="px-3.5 py-2 text-on-surface-variant">
                    <span className="font-label text-label-md">Mean Conf</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {Object.keys(groupedClasses).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3.5 py-4 text-center font-body text-body-sm text-on-surface-variant">
                      {isAnalyzingFrame
                        ? 'Running local TensorFlow.js object detection...'
                        : 'No objects above the selected confidence threshold in this frame.'}
                    </td>
                  </tr>
                ) : (
                  Object.keys(groupedClasses).map((cls) => {
                    const g = groupedClasses[cls];
                    return (
                      <tr key={cls} className="hover:bg-surface-container-low transition-colors duration-state-change">
                        <td className="px-3.5 py-2 text-on-surface">
                          <span className="font-body text-body-sm">{cls}</span>
                        </td>
                        <td className="px-3.5 py-2 text-on-surface tabular-nums">
                          <span className="font-mono text-mono-md">{g.count}</span>
                        </td>
                        <td className="px-3.5 py-2 text-secondary tabular-nums">
                          <span className="font-mono text-mono-md">{(g.sum / g.count).toFixed(2)}</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
};
