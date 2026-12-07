import type { ReactNode } from 'react';

import { Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { LuFolder, LuImages, LuLock } from 'react-icons/lu';

import { describeWatermark, formatBytes } from './format';

import type { PhotoVersions, VersionInfo, WatermarkSettings } from '../../../../shared/api';

/** The preview shows the private original (no image: it has no public URL) or one of the versions. */
export const ORIGINAL = 'original';

/** Versions offered as tabs above the preview: the gallery size and the enlarged view, or lina_page alone. */
const FEATURED = ['lina_thumb', 'lina_view', 'lina_page'];

type Props = {
  data: PhotoVersions | null;
  /** ORIGINAL or the name of a version. */
  preview: string;
  setPreview: (name: string) => void;
  alt: string;
  watermark: WatermarkSettings | null;
};

const OriginalRow = ({ icon, label, value }: { icon: ReactNode; label: string; value: string }) => (
  <div className='flex items-center gap-2 text-xs'>
    <span className='flex size-3.5 shrink-0 items-center justify-center text-smoke'>{icon}</span>
    <span className='min-w-0 flex-1 text-ash'>{label}</span>
    <span className='truncate font-code t-small'>{value}</span>
  </div>
);

/** Left column of "02 · Versiones": version selector, the image with its watermark label, and the original. */
export const VersionPreview = ({ data, preview, setPreview, alt, watermark }: Props) => {
  const needed = data?.versions.filter(v => v.needed) ?? [];
  const tabs: Array<VersionInfo> = needed.filter(v => FEATURED.includes(v.name) || v.name === preview);
  const shown = preview === ORIGINAL ? null : (needed.find(v => v.name === preview) ?? null);

  return (
    <div className='flex w-[25rem] shrink-0 flex-col gap-3'>
      <div
        role='tablist'
        aria-label='Versión en la vista previa'
        className='flex gap-0.5 rounded-lg border border-border bg-background-paper p-[3px]'
      >
        {[{ name: ORIGINAL, label: 'Original' }, ...tabs.map(v => ({ name: v.name, label: v.name }))].map(tab => (
          <button
            key={tab.name}
            type='button'
            role='tab'
            aria-selected={preview === tab.name}
            onClick={() => setPreview(tab.name)}
            className={cn(
              'min-w-0 flex-1 truncate rounded-md px-2.5 py-1.5 font-code t-small transition-colors',
              preview === tab.name ? 'bg-raised text-foreground' : 'text-ash hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className='relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-lg bg-raised'>
        {shown?.url ? (
          <img
            key={shown.url}
            src={shown.url}
            alt={alt}
            draggable={false}
            className='size-full rounded-lg object-contain'
          />
        ) : preview === ORIGINAL ? (
          <div className='flex max-w-[16rem] flex-col items-center gap-2 text-center'>
            <LuLock className='size-5 text-smoke' />
            <Typography variant='small' noPadding className='text-ash'>
              El original es privado (authenticated): no tiene URL pública para mostrarlo aquí.
            </Typography>
          </div>
        ) : (
          <Typography variant='small' noPadding className='text-smoke'>
            {data ? 'Esta versión aún no existe' : 'Leyendo Cloudinary…'}
          </Typography>
        )}
        {shown?.watermark && watermark && (
          <div className='absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-[5px] text-[0.625rem] whitespace-nowrap'>
            <span className='font-title t-small font-extrabold'>LN</span>
            <span className='font-code text-ash'>{describeWatermark(watermark)}</span>
          </div>
        )}
      </div>
      {data && (
        <div className='flex flex-col gap-2 rounded-lg border border-border bg-background-paper p-3.5'>
          <OriginalRow icon={<LuLock />} label='Original' value='authenticated · sin URL pública' />
          <OriginalRow icon={<LuFolder />} label='public_id' value={data.original.publicId} />
          <OriginalRow
            icon={<LuImages />}
            label='Archivo'
            value={`${data.original.size} · ${formatBytes(data.original.bytes)}`}
          />
          {!data.original.matchesSanity && (
            <Typography variant='small' noPadding className='text-gold'>
              El tamaño en Sanity no coincide con el archivo en Cloudinary: vuelve a subirlo para corregirlo.
            </Typography>
          )}
        </div>
      )}
    </div>
  );
};
