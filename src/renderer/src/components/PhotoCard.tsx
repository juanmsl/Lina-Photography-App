import { cn } from 'polpo/helpers';
import { LuImageOff } from 'react-icons/lu';

import { StatusBadge } from './StatusBadge';

import type { Photo } from '../../../shared/api';

type Props = { photo: Photo; selected: boolean; onSelect: () => void };

/** A photo in the grid: its signed thumbnail (or a placeholder), its status and its file. */
export const PhotoCard = ({ photo, selected, onSelect }: Props) => (
  <button
    type='button'
    onClick={onSelect}
    aria-pressed={selected}
    className='group flex min-w-0 flex-col gap-2 text-left'
  >
    <div
      className={cn(
        'relative aspect-[4/5] w-full overflow-hidden rounded-md bg-raised outline-2 -outline-offset-2 transition-[outline-color]',
        selected ? 'outline-gold' : 'outline-transparent group-hover:outline-graphite',
      )}
    >
      {photo.thumbUrl ? (
        <img
          src={photo.thumbUrl}
          alt={photo.description}
          loading='lazy'
          draggable={false}
          className='size-full object-cover'
        />
      ) : (
        <div className='flex size-full flex-col items-center justify-center gap-2 p-4 text-center text-smoke'>
          <LuImageOff className='size-5' />
          <span className='line-clamp-3 t-small'>{photo.description}</span>
        </div>
      )}
      <div className='absolute bottom-2.5 left-2.5'>
        <StatusBadge status={photo.status} />
      </div>
      {!photo.watermark && (
        <span className='absolute top-2.5 right-2.5 rounded-full bg-ink/80 px-2 py-0.5 font-code text-[0.625rem] text-gold'>
          sin marca
        </span>
      )}
    </div>
    <div className='flex min-w-0 flex-col gap-0.5'>
      <span className='truncate t-label font-medium text-foreground'>{photo.title}</span>
      <span className='truncate font-code t-small text-smoke'>
        {photo.file} · {photo.width} × {photo.height}
      </span>
    </div>
  </button>
);
