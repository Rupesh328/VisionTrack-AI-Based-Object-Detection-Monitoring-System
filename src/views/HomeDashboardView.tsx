import React from 'react';
import { DASHBOARD_CLASS_DISTRIBUTION } from '../data/presets';
import { HistorySession, NavRoute } from '../types/vision';
import { exportHistoryCsv } from '../utils/exportUtils';

interface HomeDashboardViewProps {
  sessions: HistorySession[];
  onNavigate: (route: NavRoute) => void;
  onInspectSession: (session: HistorySession) => void;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  sessions,
  onNavigate,
  onInspectSession,
}) => {
  // Combine baseline telemetry (36 prior sessions + 6 listed = 42, 1,482 total objects) with any newly added runs
  const extraSessions = Math.max(0, sessions.length - 6);
  const extraObjects = sessions
    .slice(0, extraSessions)
    .reduce((acc, s) => acc + s.objects, 0);
  const totalObjects = 1482 + extraObjects;
  const totalSessions = 42 + extraSessions;
  const imgCount = 29 + sessions.slice(0, extraSessions).filter((s) => s.mode === 'Image').length;
  const vidCount = 13 + sessions.slice(0, extraSessions).filter((s) => s.mode !== 'Image').length;

  const recentFour = sessions.slice(0, 4);

  return (
    <main className="flex-1 p-6 flex flex-col gap-6 max-w-7xl w-full mx-auto">
      {/* KPI Summary Strip */}
      <section aria-label="System Telemetry Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-on-surface-variant">Total Objects Detected</h2>
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              center_focus_strong
            </span>
          </header>
          <div className="flex items-baseline gap-2">
            <p className="font-display text-display-md text-on-surface tabular-nums">
              {totalObjects.toLocaleString()}
            </p>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">+12.4%</span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">Across 18 COCO classes</p>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-on-surface-variant">Inference Sessions</h2>
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              layers
            </span>
          </header>
          <div className="flex items-baseline gap-2">
            <p className="font-display text-display-md text-on-surface tabular-nums">
              {totalSessions}
            </p>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {imgCount} img / {vidCount} vid
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">Saved in local session store</p>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-on-surface-variant">Avg. Frame Latency</h2>
            <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
              speed
            </span>
          </header>
          <div className="flex items-baseline gap-2">
            <p className="font-display text-display-md text-on-surface tabular-nums">28 ms</p>
            <span className="font-mono text-mono-sm text-secondary tabular-nums">35.7 FPS</span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">640×640 input resolution</p>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-on-surface-variant">Mean Confidence</h2>
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              verified
            </span>
          </header>
          <div className="flex items-baseline gap-2">
            <p className="font-display text-display-md text-on-surface tabular-nums">0.84</p>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">≥ 0.50 gate</span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">Pretrained COCO baseline</p>
        </article>
      </section>

      {/* Detection Modules */}
      <section aria-label="Detection Workflows" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-on-surface">Detection Pipelines</h2>
          <span className="font-body text-body-sm text-on-surface-variant">Select an inference input source</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-4 h-full">
            <header className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-md text-on-surface">Image Object Detection</h3>
                <p className="font-body text-body-sm text-on-surface-variant">JPG, JPEG, PNG static frames</p>
              </div>
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                image_search
              </span>
            </header>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Upload images to render YOLO bounding boxes, class counts, confidence filtering, and downloadable annotated outputs.
            </p>
            <footer className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-on-surface-variant">Single-frame</span>
              <button
                type="button"
                onClick={() => onNavigate('image')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-md">Open Image Workbench</span>
              </button>
            </footer>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-4 h-full">
            <header className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-md text-on-surface">Video Object Detection</h3>
                <p className="font-body text-body-sm text-on-surface-variant">MP4, AVI, MOV frame-by-frame</p>
              </div>
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                videocam
              </span>
            </header>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Process uploaded video streams frame by frame with OpenCV, track per-frame counts, and export annotated MP4 files.
            </p>
            <footer className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-on-surface-variant">Batch stream</span>
              <button
                type="button"
                onClick={() => onNavigate('video')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-md">Open Video Pipeline</span>
              </button>
            </footer>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-4 h-full">
            <header className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-md text-on-surface">Live Camera Detection</h3>
                <p className="font-body text-body-sm text-on-surface-variant">Real-time OpenCV webcam feed</p>
              </div>
              <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
                sensors
              </span>
            </header>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Capture live camera frames with start/stop controls, real-time bounding boxes, FPS telemetry, and instant class tallies.
            </p>
            <footer className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-secondary">Device 0 Ready</span>
              <button
                type="button"
                onClick={() => onNavigate('live')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-md">Start Camera Stream</span>
              </button>
            </footer>
          </article>
        </div>
      </section>

      {/* Bottom Analytics + Recent Sessions Split */}
      <section aria-label="Analytics and Recent Sessions" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Class Distribution Chart */}
        <div className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4">
          <header className="flex items-center justify-between border-b border-outline-variant pb-3">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Class-Wise Distribution</h2>
              <p className="font-body text-body-sm text-on-surface-variant">Top detected categories across recent runs</p>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              n = {totalObjects.toLocaleString()}
            </span>
          </header>
          <div className="flex flex-col gap-3">
            {DASHBOARD_CLASS_DISTRIBUTION.map((item) => (
              <div key={item.label} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-body text-on-surface">{item.label}</span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {item.count} ({item.pctText})
                  </span>
                </div>
                <div className="w-full h-2 bg-surface-container-low rounded-sm overflow-hidden">
                  <div className={`h-full ${item.colorClass} rounded-sm`} style={{ width: item.barWidth }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Detection History Table */}
        <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Recent Detection Sessions</h2>
              <p className="font-body text-body-sm text-on-surface-variant">Latest processed images and video clips</p>
            </div>
            <button
              type="button"
              onClick={() => exportHistoryCsv(sessions, 'visiontrack_recent_sessions.csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-md">Export CSV Summary</span>
            </button>
          </header>

          <div className="w-full overflow-x-auto bg-surface-container-lowest border border-outline-variant rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-on-surface-variant">
                    <span className="font-label text-label-md">Source File</span>
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-on-surface-variant">
                    <span className="font-label text-label-md">Mode</span>
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-on-surface-variant">
                    <span className="font-label text-label-md">Objects</span>
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-on-surface-variant">
                    <span className="font-label text-label-md">Timestamp</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {recentFour.map((session) => (
                  <tr
                    key={session.id}
                    onClick={() => onInspectSession(session)}
                    className="hover:bg-surface-container-low transition-colors duration-state-change cursor-pointer"
                  >
                    <td className="px-4 py-2.5 text-on-surface">
                      <span className="font-mono text-mono-sm">{session.file}</span>
                    </td>
                    <td className="px-4 py-2.5 text-on-surface-variant">
                      <span className="font-body text-body-sm">{session.mode}</span>
                    </td>
                    <td className="px-4 py-2.5 text-on-surface tabular-nums">
                      <span className="font-mono text-mono-md">{session.objects}</span>
                    </td>
                    <td className="px-4 py-2.5 text-on-surface-variant tabular-nums">
                      <span className="font-mono text-mono-sm">{session.time.slice(-8)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
};
