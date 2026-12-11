import React from 'react';
import { TONE_STYLES } from '../data/presets';
import { DetectionItem } from '../types/vision';

interface BoundingBoxOverlayProps {
  detections: DetectionItem[];
  highlightedIndex?: number | null;
}

export const BoundingBoxOverlay: React.FC<BoundingBoxOverlayProps> = ({
  detections,
  highlightedIndex = null,
}) => {
  return (
    <div className="absolute inset-0 pointer-events-none">
      {detections.map((d, idx) => {
        const style = TONE_STYLES[d.tone] || TONE_STYLES.primary;
        const [x, y, w, h] = d.box;
        const isHighlighted = highlightedIndex === idx;
        const placeLabelInside = y < 6;

        return (
          <div
            key={`${d.label}-${idx}-${x}-${y}`}
            className={`absolute border-2 ${style.border} rounded-sm transition-opacity duration-state-change ${
              highlightedIndex !== null && !isHighlighted ? 'opacity-45' : 'opacity-100'
            }`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: `${w}%`,
              height: `${h}%`,
            }}
          >
            <span
              className={`absolute left-0 px-1.5 py-0.5 rounded-sm ${style.badge} font-mono text-mono-sm whitespace-nowrap tabular-nums ${
                placeLabelInside ? 'top-0' : '-top-5'
              }`}
            >
              {d.label} {d.conf.toFixed(2)}
            </span>
          </div>
        );
      })}
    </div>
  );
};
