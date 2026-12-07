import type { WatermarkSettings } from '../../../../shared/api';

/** File weight as the Figma file writes it: "341 KB", "1,6 MB", or a dash when there is no file. */
export const formatBytes = (bytes: number | null) =>
  bytes === null
    ? '—'
    : bytes >= 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
      : `${Math.round(bytes / 1024)} KB`;

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** "5 dic 2026". */
export const formatDay = (iso: string) => {
  const date = new Date(iso);

  return Number.isNaN(date.getTime()) ? '—' : `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

/** "marca de agua · 40 % · mosaico −30°" (with a real minus sign). */
export const describeWatermark = ({ opacity, angle }: WatermarkSettings) =>
  `marca de agua · ${opacity} % · mosaico ${String(angle).replace('-', '−')}°`;
