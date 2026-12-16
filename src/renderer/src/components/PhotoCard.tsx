import type { MouseEvent } from 'react';

import { cn } from 'polpo/helpers';
import { LuCheck, LuImageOff } from 'react-icons/lu';

import { StatusBadge } from './StatusBadge';

import type { Photo } from '../../../shared/api';

type Props = {
  photo: Photo;
  /** Part of the selection (checkbox on, gold border). */
  checked: boolean;
  /** The photo the inspector shows. */
  focused: boolean;
  /** A click on the card; ⌘ or ⇧ adds it to the selection like the checkbox. */
  onSelect: (event: MouseEvent) => void;
  /** Without it the card has no checkbox (the gallery order). */
  onToggle?: () => void;
  /** A double click: opens "02 · Versiones" (only for photos in Cloudinary). */
  onOpen?: () => void;
};

/** A photo in the grid (Figma "Tarjeta de foto"): thumbnail, checkbox, status, file and size. */
export const PhotoCard = ({ photo, checked, focused, onSelect, onToggle, onOpen }: Props) => (
  <div className='group relative flex min-w-0 flex-col gap-2'>
    <button
      type='button'
      onClick={onSelect}
      onDoubleClick={onOpen}
      aria-pressed={focused}
      title={onOpen ? `${photo.title} · doble clic para ver su detalle` : photo.title}
      className='flex min-w-0 flex-col gap-2 text-left'
    >
      <div
        className={cn(
          'photo-thumb relative w-full overflow-hidden rounded-md border-2 bg-raised transition-colors',
          checked || focused ? 'border-gold' : 'border-transparent group-hover:border-graphite',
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
        <div className='absolute bottom-2 left-2'>
          <StatusBadge status={photo.status} changed={photo.changed} />
        </div>
        {!photo.watermark && (
          <span className='absolute top-2 right-2 rounded-full bg-ink/80 px-2 py-0.5 font-code t-small text-gold'>
            sin marca
          </span>
        )}
      </div>
      <div className='flex min-w-0 flex-col gap-0.5 font-code'>
        <span className='truncate t-caption font-medium text-foreground'>{photo.file}</span>
        <span className='truncate t-small text-smoke'>
          {photo.width} × {photo.height}
        </span>
      </div>
    </button>
    {onToggle && (
      <button
        type='button'
        role='checkbox'
        aria-checked={checked}
        aria-label={`Seleccionar ${photo.file}`}
        onClick={onToggle}
        className={cn(
          'absolute top-2 left-2 flex size-5 items-center justify-center rounded-[0.3125rem] border-[1.5px] shadow-[0_0_0_1px_rgba(10,10,11,0.5),0_1px_4px_rgba(0,0,0,0.4)] transition-colors',
          checked ? 'border-gold bg-gold text-ink' : 'border-bone bg-ink/55 text-transparent hover:bg-ink/70',
        )}
      >
        <LuCheck className='size-3.5' strokeWidth={3} />
      </button>
    )}
  </div>
);
