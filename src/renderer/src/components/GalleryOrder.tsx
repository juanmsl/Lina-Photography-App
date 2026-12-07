import { Button, Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useState } from 'react';
import { LuGripVertical, LuSave } from 'react-icons/lu';

import { api } from '../api';

import { PhotoCard } from './PhotoCard';

import type { Library, Photo, Project } from '../../../shared/api';

type Props = {
  project: Project;
  library: Library;
  onLibrary: (library: Library) => void;
  onClose: () => void;
};

const move = (keys: Array<string>, key: string, before: string | null) => {
  const rest = keys.filter(k => k !== key);
  const at = before === null ? rest.length : rest.indexOf(before);

  return [...rest.slice(0, at), key, ...rest.slice(at)];
};

/**
 * Reordering a project's gallery: drag a photo onto another to put it before
 * that one (or onto the end slot). The rows keep their sizes, so the page keeps
 * its rhythm of one and two photos; only which photo goes where changes.
 */
export const GalleryOrder = ({ project, library, onLibrary, onClose }: Props) => {
  const initial = [...new Set(project.gallery.flatMap(row => row.keys))];
  const [keys, setKeys] = useState(initial);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const byKey = new Map(library.photos.map(p => [p.key, p]));
  const photos = keys.map(k => byKey.get(k)).filter((p): p is Photo => Boolean(p));
  const changed = keys.join() !== initial.join();
  // Row number of each position, to show where a photo lands on the page.
  const rowOf: Array<number> = project.gallery.flatMap((row, i) => row.keys.map(() => i + 1));

  const drop = (before: string | null) => {
    if (dragging && dragging !== before) setKeys(current => move(current, dragging, before));

    setDragging(null);
    setOver(null);
  };

  const save = async () => {
    setSaving(true);
    setError(null);

    try {
      onLibrary(
        await api.reorderGallery(
          project._id,
          photos.map(p => p._id),
        ),
      );
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className='grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-x-5 gap-y-6'>
        {photos.map((photo, i) => (
          <div
            key={photo._id}
            draggable
            onDragStart={event => {
              event.dataTransfer.effectAllowed = 'move';
              setDragging(photo.key);
            }}
            onDragEnd={() => {
              setDragging(null);
              setOver(null);
            }}
            onDragOver={event => {
              event.preventDefault();
              setOver(photo.key);
            }}
            onDrop={event => {
              event.preventDefault();
              drop(photo.key);
            }}
            className={cn(
              'relative flex min-w-0 cursor-grab flex-col rounded-md transition-opacity active:cursor-grabbing',
              dragging === photo.key && 'opacity-40',
              over === photo.key &&
                dragging !== photo.key &&
                'before:absolute before:-left-3 before:inset-y-0 before:w-0.5 before:rounded-full before:bg-gold',
            )}
          >
            <span className='absolute top-2.5 left-2.5 z-10 flex items-center gap-1 rounded-full bg-ink/80 px-2 py-0.5 font-code text-[0.625rem] text-bone'>
              <LuGripVertical className='size-3' /> {i + 1} · fila {rowOf[i]}
            </span>
            <PhotoCard photo={photo} checked={false} focused={false} onSelect={() => undefined} />
          </div>
        ))}
        <div
          onDragOver={event => {
            event.preventDefault();
            setOver('end');
          }}
          onDrop={event => {
            event.preventDefault();
            drop(null);
          }}
          className={cn(
            'flex aspect-[4/5] items-center justify-center rounded-md border border-dashed p-4 text-center t-small text-smoke',
            over === 'end' ? 'border-gold text-gold' : 'border-border',
          )}
        >
          Suelta aquí para dejarla al final
        </div>
      </div>
      <div className='sticky bottom-0 mt-auto flex items-center gap-4 rounded-lg border border-border bg-raised px-4 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.5)]'>
        <div className='flex min-w-0 flex-1 flex-col'>
          <span className='t-label font-medium text-foreground'>Orden de la galería · {photos.length} fotos</span>
          <span className='t-small text-smoke'>
            Arrastra una foto sobre otra para ponerla antes. Las filas conservan su tamaño.
          </span>
          {error && <span className='t-small text-coral'>{error}</span>}
        </div>
        <Button color='primary' variant='text' size='small' disabled={saving} onClick={onClose}>
          Descartar
        </Button>
        <Button color='primary' size='small' disabled={!changed} isLoading={saving} onClick={() => void save()}>
          <LuSave /> Guardar orden
        </Button>
      </div>
      {!photos.length && (
        <Typography variant='label' className='text-smoke'>
          La galería de este proyecto está vacía.
        </Typography>
      )}
    </>
  );
};
