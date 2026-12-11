import React from 'react';
import { DASHBOARD_CLASS_DISTRIBUTION } from '../data/presets';
import { HistorySession } from '../types/vision';
import { exportHistoryCsv } from '../utils/exportUtils';

interface DetectionAnalyticsViewProps {
  sessions: HistorySession[];
}

export const DetectionAnalyticsView: React.FC<DetectionAnalyticsViewProps> = ({ sessions }) => {
  const modeCounts = sessions.reduce(
    (acc, s) => {
      acc[s.mode] = (acc[s.mode] || 0) + s.objects;
      return acc;
    },
    { Image: 0, Video: 0, Live: 0 } as Record<string, number>
  );

  const totalSessionObjects = Math.max(
    1,
    Object.values(modeCounts).reduce((a, b) => a + b, 0)
  );

  const avgConf =
    sessions.length > 0
      ? (sessions.reduce((sum, s) => sum + parseFloat(s.conf || '0.84'), 0) / sessions.length).toFixed(2)
      : '0.84';

  const confidenceBuckets = [
    { range: '0.90 – 1.00', count: 486, pct: 33, tone: 'bg-secondary' },
    { range: '0.75 – 0.89', count: 642, pct: 43, tone: 'bg-primary' },
    { range: '0.50 – 0.74', count: 294, pct: 20, tone: 'bg-primary-container' },
    { range: '0.10 – 0.49', count: 60, pct: 4, tone: 'bg-tertiary' },
  ];

  return (
    <main className="flex-1 p-6 flex flex-col gap-6 max-w-7xl w-full mx-auto">
      {/* Top Analytics KPIs */}
      <section aria-label="Analytics Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Logged Session Objects</span>
          <p className="font-display text-display-md text-on-surface tabular-nums">
            {totalSessionObjects.toLocaleString()}
          </p>
          <span className="font-body text-body-sm text-on-surface-variant">
            Across {sessions.length} active records
          </span>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Mean Confidence</span>
          <p className="font-display text-display-md text-secondary tabular-nums">{avgConf}</p>
          <span className="font-body text-body-sm text-on-surface-variant">Weighted across sessions</span>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Peak Video Throughput</span>
          <p className="font-display text-display-md text-on-surface tabular-nums">35.7 FPS</p>
          <span className="font-body text-body-sm text-on-surface-variant">28 ms median frame time</span>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Dominant Class</span>
          <p className="font-display text-display-md text-primary">person</p>
          <span className="font-body text-body-sm text-on-surface-variant">41.4% of total detections</span>
        </article>
      </section>

      {/* Distribution Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4">
          <header className="flex items-center justify-between border-b border-outline-variant pb-3">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">COCO Class Frequency</h2>
              <p className="font-body text-body-sm text-on-surface-variant">Cumulative object counts by category</p>
            </div>
            <button
              type="button"
              onClick={() => exportHistoryCsv(sessions, 'visiontrack_analytics_export.csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-md">Export CSV</span>
            </button>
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

        <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4">
          <header className="border-b border-outline-variant pb-3">
            <h2 className="font-headline text-headline-md text-on-surface">Confidence Score Histogram</h2>
            <p className="font-body text-body-sm text-on-surface-variant">Distribution of inference scores across thresholds</p>
          </header>

          <div className="flex flex-col gap-3">
            {confidenceBuckets.map((bucket) => (
              <div key={bucket.range} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-mono text-mono-sm text-on-surface">{bucket.range}</span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {bucket.count} ({bucket.pct}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-surface-container-low rounded-sm overflow-hidden">
                  <div className={`h-full ${bucket.tone} rounded-sm`} style={{ width: `${bucket.pct * 2}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-4 border-t border-outline-variant grid grid-cols-3 gap-3">
            {(['Image', 'Video', 'Live'] as const).map((mode) => {
              const count = modeCounts[mode] || 0;
              const pct = Math.round((count / totalSessionObjects) * 100);
              return (
                <div key={mode} className="bg-surface-container-low border border-outline-variant rounded p-3 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">{mode} Pipeline</span>
                  <span className="font-headline text-headline-lg text-on-surface tabular-nums">{count}</span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">{pct}% share</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
};
