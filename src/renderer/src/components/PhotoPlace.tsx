import { Button, Select, Typography } from 'polpo/components';
import { useState } from 'react';
import { LuArrowRight, LuSun } from 'react-icons/lu';

import { api } from '../api';
import { projectsWith } from '../status';

import type { Library, Photo, Project } from '../../../shared/api';

type Props = {
  photo: Photo;
  library: Library;
  /** The project being viewed, if any: the one the photo moves out of when it is in several. */
  viewed: Project | null;
  onLibrary: (library: Library) => void;
  /** Categoría above Proyecto (02 · Detalle de la foto) instead of side by side (the inspector). */
  stacked?: boolean;
};

/**
 * "Ubicación" in the inspector (Figma 01) and in 02 · Detalle de la foto: the photo's category and project.
 * Choosing another project and "Mover" takes the photo out of its project and
 * puts it at the end of the new one's gallery. Also sets the photo as its
 * project's cover.
 */
export const PhotoPlace = ({ photo, library, viewed, onLibrary, stacked = false }: Props) => {
  const usedIn = projectsWith(library, photo.key);
  // The project the photo leaves: the one in view, or its only project.
  const from = viewed && usedIn.includes(viewed) ? viewed : usedIn.length === 1 ? usedIn[0] : null;
  const ambiguous = !from && usedIn.length > 1;

  const categoryLabel = (id: string) => library.categories.find(c => c._id === id)?.label ?? '';
  const [categoryId, setCategoryId] = useState<string | null>(from?.categoryId ?? null);
  const [toId, setToId] = useState<string | null>(from?._id ?? null);
  const [busy, setBusy] = useState<'move' | 'cover' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const projectsOf = library.projects.filter(p => p.categoryId === categoryId);
  const to = library.projects.find(p => p._id === toId) ?? null;
  const isCoverOfFrom = from?.coverKey === photo.key;
  const canMove = Boolean(to && to._id !== from?._id && !isCoverOfFrom && !ambiguous);

  const run = async (kind: 'move' | 'cover', action: () => Promise<Library>) => {
    setBusy(kind);
    setError(null);

    try {
      onLibrary(await action());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const titleOf = (label: string | null) =>
    library.projects.find(p => p.title === label && p.categoryId === categoryId);

  return (
    <section className={stacked ? 'flex flex-col gap-2.5' : 'flex flex-col gap-3'}>
      <span className='eyebrow'>Ubicación</span>
      {ambiguous ? (
        <Typography variant='label' noPadding className='text-ash'>
          En {usedIn.map(p => p.title).join(' · ')}. Ábrela desde uno de esos proyectos para moverla.
        </Typography>
      ) : (
        <>
          <div className={stacked ? 'flex flex-col gap-2.5' : 'grid grid-cols-2 gap-2.5'}>
            <Select
              name='place-category'
              label='Categoría'
              placeholder='Elige'
              options={library.categories.map(c => c.label)}
              value={categoryId ? categoryLabel(categoryId) : null}
              setValue={value => {
                const next = library.categories.find(c => c.label === (value as string | null));

                setCategoryId(next?._id ?? null);
                setToId(next && next._id === from?.categoryId ? from._id : null);
              }}
            />
            <Select
              name='place-project'
              label='Proyecto'
              placeholder='Elige'
              options={projectsOf.map(p => p.title)}
              value={to?.title ?? null}
              setValue={value => setToId(titleOf(value as string | null)?._id ?? null)}
            />
          </div>
          {to && to._id !== from?._id && (
            <div className='flex flex-col gap-2'>
              {isCoverOfFrom ? (
                <Typography variant='small' noPadding className='text-gold'>
                  Es la portada de {from?.title}: elige otra portada para ese proyecto antes de moverla.
                </Typography>
              ) : (
                <Typography variant='small' noPadding className='text-smoke'>
                  {from ? `Sale de ${from.title} y va` : 'Va'} al final de la galería de {to.title}.
                </Typography>
              )}
              <div className='flex gap-2'>
                <Button
                  color='primary'
                  size='small'
                  disabled={!canMove}
                  isLoading={busy === 'move'}
                  onClick={() => void run('move', () => api.movePhoto(photo._id, from?._id ?? null, to._id))}
                >
                  <LuArrowRight /> {from ? `Mover a ${to.title}` : `Agregar a ${to.title}`}
                </Button>
                <Button
                  color='primary'
                  variant='text'
                  size='small'
                  onClick={() => {
                    setCategoryId(from?.categoryId ?? null);
                    setToId(from?._id ?? null);
                  }}
                >
                  Descartar
                </Button>
              </div>
            </div>
          )}
          {from && to?._id === from._id && (
            <div className='flex items-center gap-2'>
              {isCoverOfFrom ? (
                <span className='flex items-center gap-1.5 t-label text-gold'>
                  <LuSun className='size-3.5' /> Portada de {from.title}
                </span>
              ) : (
                <Button
                  color='primary'
                  variant='outlined'
                  size='small'
                  className='w-full'
                  isLoading={busy === 'cover'}
                  onClick={() => void run('cover', () => api.setCover(from._id, photo._id))}
                >
                  <LuSun /> Usar como portada de {from.title}
                </Button>
              )}
            </div>
          )}
        </>
      )}
      {error && (
        <Typography variant='small' className='text-alert-500'>
          {error}
        </Typography>
      )}
    </section>
  );
};
