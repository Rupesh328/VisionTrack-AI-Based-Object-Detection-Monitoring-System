import React from 'react';
import { NavRoute, VisionSettings } from '../types/vision';
import { getModelShortName, ModelStatusSnapshot } from '../utils/localDetector';

interface AppShellProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  pageTitle: string;
  headerChip: string;
  activeConfidence: number;
  settings: VisionSettings;
  modelStatus: ModelStatusSnapshot;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ route: NavRoute; label: string; icon: string }> = [
  { route: 'home', label: 'Home Dashboard', icon: 'dashboard' },
  { route: 'image', label: 'Image Detection', icon: 'image_search' },
  { route: 'video', label: 'Video Detection', icon: 'videocam' },
  { route: 'live', label: 'Live Camera Detection', icon: 'sensors' },
  { route: 'analytics', label: 'Detection Analytics', icon: 'bar_chart' },
  { route: 'history', label: 'Detection History', icon: 'history' },
  { route: 'settings', label: 'Settings', icon: 'tune' },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  pageTitle,
  headerChip,
  activeConfidence,
  settings,
  modelStatus,
  headerAction,
  children,
}) => {
  const shortModel = getModelShortName(settings.modelWeights);
  const backendLabel =
    modelStatus.backend === 'webgl'
      ? 'WebGL GPU'
      : modelStatus.backend === 'cpu'
        ? 'CPU Local'
        : 'TF.js Auto';

  const badgeToneClass =
    modelStatus.status === 'error'
      ? 'bg-error-container text-on-error-container'
      : modelStatus.status === 'loading'
        ? 'bg-surface-variant text-primary'
        : 'bg-secondary-container text-on-secondary-container';

  const dotClass =
    modelStatus.status === 'error'
      ? 'bg-error'
      : modelStatus.status === 'loading'
        ? 'bg-primary'
        : 'bg-secondary';

  const badgeLabel =
    modelStatus.status === 'loading'
      ? 'Loading Weights...'
      : modelStatus.status === 'error'
        ? 'Model Error'
        : `${shortModel} Ready`;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-surface text-on-surface font-body">
      {/* Persistent Left Navigation Rail */}
      <aside className="w-full md:w-60 shrink-0 bg-surface-container-lowest border-b md:border-b-0 md:border-r border-outline-variant flex flex-col justify-between min-h-0 md:min-h-screen">
        <div className="flex flex-col">
          <div className="h-14 px-5 border-b border-outline-variant flex items-center gap-2.5">
            <span className="w-7 h-7 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                center_focus_strong
              </span>
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface leading-none">
                VisionTrack
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Local TF.js Workbench
              </span>
            </div>
          </div>

          <nav aria-label="Primary Navigation" className="p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2 rounded text-left whitespace-nowrap shrink-0 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? 'bg-surface-variant text-primary font-label text-label-lg'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-body text-body-md'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-outline-variant hidden md:flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-on-surface-variant">Model Engine</span>
            <span
              role="status"
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm ${badgeToneClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
              <span className="font-label text-label-sm">{badgeLabel}</span>
            </span>
          </div>
          <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            COCO 80-Class On-Device
          </p>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Shell Header */}
        <header className="h-14 px-6 bg-surface-container-lowest border-b border-outline-variant flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-headline text-headline-md text-on-surface truncate">
              {pageTitle}
            </h1>
            <span className="hidden sm:inline-block font-mono text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-sm border border-outline-variant whitespace-nowrap shrink-0">
              {headerChip}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap shrink-0">
              <span>Conf: {activeConfidence.toFixed(2)}</span>
              <span>•</span>
              <span>{backendLabel}</span>
            </span>

            {headerAction ? (
              headerAction
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('image')}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded bg-primary text-on-primary hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  upload_file
                </span>
                <span className="font-label text-label-md">New Detection</span>
              </button>
            )}
          </div>
        </header>

        {children}
      </div>
    </div>
  );
};
