import { TONE_STYLES } from '../data/presets';
import { DetectionItem, HistorySession } from '../types/vision';

export function downloadTextFile(filename: string, content: string, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportDetectionsCsv(filename: string, detections: DetectionItem[]) {
  const header = 'Class,Confidence,BBox_Percent(x y w h),BBox_Pixels(x y w h)\n';
  const rows = detections
    .map((d) => `"${d.label}",${d.conf.toFixed(2)},"[${d.box.join(', ')}]","${d.px}"`)
    .join('\n');
  const baseName = filename.replace(/\.[^.]+$/, '');
  downloadTextFile(`${baseName}_detections.csv`, header + rows);
}

export function exportHistoryCsv(sessions: HistorySession[], filename = 'visiontrack_detection_history.csv') {
  const header = 'Session,Source File,Mode,Model,Objects,Mean Conf,Timestamp\n';
  const rows = sessions
    .map((s) => `"${s.id}","${s.file}","${s.mode}","${s.model}",${s.objects},${s.conf},"${s.time}"`)
    .join('\n');
  downloadTextFile(filename, header + rows);
}

export async function exportAnnotatedImage(
  sourceElement: HTMLImageElement | HTMLVideoElement | null,
  imageSrc: string,
  filename: string,
  detections: DetectionItem[]
): Promise<void> {
  const canvas = document.createElement('canvas');
  let width = 1280;
  let height = 720;

  if (sourceElement instanceof HTMLVideoElement && sourceElement.videoWidth > 0) {
    width = sourceElement.videoWidth;
    height = sourceElement.videoHeight;
  } else if (sourceElement instanceof HTMLImageElement && sourceElement.naturalWidth > 0) {
    width = sourceElement.naturalWidth;
    height = sourceElement.naturalHeight;
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let drawn = false;
  try {
    if (sourceElement instanceof HTMLVideoElement && sourceElement.readyState >= 2) {
      ctx.drawImage(sourceElement, 0, 0, width, height);
      drawn = true;
    } else if (imageSrc) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = imageSrc;
      });
      ctx.drawImage(img, 0, 0, width, height);
      drawn = true;
    }
  } catch {
    drawn = false;
  }

  if (!drawn) {
    ctx.fillStyle = '#F2F4F7';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#434655';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`VisionTrack Annotated Frame — ${filename}`, 32, 48);
  }

  // Draw bounding boxes
  detections.forEach((d) => {
    const [xPct, yPct, wPct, hPct] = d.box;
    const x = (xPct / 100) * width;
    const y = (yPct / 100) * height;
    const w = (wPct / 100) * width;
    const h = (hPct / 100) * height;
    const color = TONE_STYLES[d.tone]?.stroke ?? '#0037B0';

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, Math.round(width / 420));
    ctx.strokeRect(x, y, w, h);

    const text = `${d.label} ${d.conf.toFixed(2)}`;
    ctx.font = '500 14px "Red Hat Mono", monospace';
    const textWidth = ctx.measureText(text).width;
    const badgeH = 22;
    const badgeY = Math.max(0, y - badgeH);
    ctx.fillStyle = color;
    ctx.fillRect(x, badgeY, textWidth + 12, badgeH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(text, x + 6, badgeY + 15);
  });

  try {
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    const baseName = filename.replace(/\.[^.]+$/, '');
    link.href = dataUrl;
    link.download = `${baseName}_annotated.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    // Fallback if canvas tainted by external CORS image
    exportDetectionsCsv(filename, detections);
  }
}
