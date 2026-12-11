import React, { useMemo, useState } from 'react';
import { DetectionMode, HistorySession } from '../types/vision';
import { exportHistoryCsv } from '../utils/exportUtils';

interface DetectionHistoryViewProps {
  sessions: HistorySession[];
  onInspectSession: (session: HistorySession) => void;
}

const MODE_FILTERS: Array<'All' | DetectionMode> = ['All', 'Image', 'Video', 'Live'];

export const DetectionHistoryView: React.FC<DetectionHistoryViewProps> = ({
  sessions,
  onInspectSession,
}) => {
  const [activeMode, setActiveMode] = useState<'All' | DetectionMode>('All');
  const [query, setQuery] = useState('');

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      const matchMode = activeMode === 'All' || s.mode === activeMode;
      const matchQuery = !q || s.file.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
      return matchMode && matchQuery;
    });
  }, [sessions, activeMode, query]);

  return (
    <main className="flex-1 p-6 flex flex-col gap-5 max-w-7xl w-full mx-auto">
      {/* Filter & Export Bar */}
      <section
        aria-label="History Filters"
        className="bg-surface-container-lowest border border-outline-variant rounded p-4 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by filename..."
            aria-label="Filter detection history by filename"
            className="w-64 rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <div className="flex items-center gap-1.5">
            {MODE_FILTERS.map((mode) => {
              const active = activeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setActiveMode(mode)}
                  className={`px-3 py-1.5 rounded border font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-primary bg-surface-variant text-primary'
                      : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => exportHistoryCsv(filteredRows, 'visiontrack_full_history.csv')}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            download
          </span>
          <span className="font-label text-label-md">Export Full History CSV</span>
        </button>
      </section>

      {/* History Table */}
      <div className="w-full overflow-x-auto bg-surface-container-lowest border border-outline-variant rounded">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant">
            <tr>
              <th scope="col" className="px-4 py-3 text-on-surface-variant">
                <span className="font-label text-label-md">Session</span>
              </th>
              <th scope="col" className="px-4 py-3 text-on-surface-variant">
                <span className="font-label text-label-md">Source File</span>
              </th>
              <th scope="col" className="px-4 py-3 text-on-surface-variant">
                <span className="font-label text-label-md">Mode</span>
              </th>
              <th scope="col" className="px-4 py-3 text-on-surface-variant">
                <span className="font-label text-label-md">Model</span>
              </th>
              <th scope="col" className="px-4 py-3 text-on-surface-variant">
                <span className="font-label text-label-md">Objects</span>
              </th>
              <th scope="col" className="px-4 py-3 text-on-surface-variant">
                <span className="font-label text-label-md">Mean Conf</span>
              </th>
              <th scope="col" className="px-4 py-3 text-on-surface-variant">
                <span className="font-label text-label-md">Timestamp</span>
              </th>
              <th scope="col" className="px-4 py-3 text-on-surface-variant text-right">
                <span className="font-label text-label-md">Outputs</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center font-body text-body-md text-on-surface-variant">
                  No detection sessions match the current filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((s) => (
                <tr key={s.id} className="hover:bg-surface-container-low transition-colors duration-state-change">
                  <td className="px-4 py-3 text-on-surface-variant tabular-nums">
                    <span className="font-mono text-mono-sm">{s.id}</span>
                  </td>
                  <td className="px-4 py-3 text-on-surface">
                    <span className="font-mono text-mono-sm">{s.file}</span>
                  </td>
                  <td className="px-4 py-3 text-on-surface-variant">
                    <span className="font-body text-body-sm">{s.mode}</span>
                  </td>
                  <td className="px-4 py-3 text-on-surface-variant">
                    <span className="font-mono text-mono-sm">{s.model}</span>
                  </td>
                  <td className="px-4 py-3 text-on-surface tabular-nums">
                    <span className="font-mono text-mono-md">{s.objects}</span>
                  </td>
                  <td className="px-4 py-3 text-secondary tabular-nums">
                    <span className="font-mono text-mono-md">{s.conf}</span>
                  </td>
                  <td className="px-4 py-3 text-on-surface-variant tabular-nums">
                    <span className="font-mono text-mono-sm">{s.time}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectSession(s)}
                        className="font-label text-label-md text-primary hover:underline"
                      >
                        Inspect
                      </button>
                      <span className="text-outline-variant" aria-hidden="true">
                        |
                      </span>
                      <button
                        type="button"
                        onClick={() => exportHistoryCsv([s], `${s.id.toLowerCase()}_session.csv`)}
                        className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
                      >
                        CSV
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
};
