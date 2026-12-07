import { Button, Typography } from 'polpo/components';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { LuChevronRight, LuFileUp, LuRefreshCw, LuTrash2 } from 'react-icons/lu';

import { api } from '../api';
import { StatusBadge } from '../components/StatusBadge';
import { ORIGINAL, VersionPreview } from '../components/versions/VersionPreview';
import { VersionsTable } from '../components/versions/VersionsTable';
import { formatDay } from '../components/versions/format';
import { projectsWith } from '../status';

import type { Library, Photo, PhotoVersions, WatermarkSettings } from '../../../shared/api';

type Props = {
  photo: Photo;
  /** For the breadcrumb (category › project); without it the breadcrumb starts at "Biblioteca". */
  library?: Library;
  onBack: () => void;
  setLibrary: (library: Library) => void;
  onDelete: (photo: Photo) => void;
};

/** "Categoría › Proyecto" of the first project that uses the photo, or "Biblioteca". */
const placeOf = (photo: Photo, library?: Library): Array<string> => {
  if (!library) return ['Biblioteca'];

  const project = projectsWith(library, photo.key)[0];

  if (!project) return ['Biblioteca', 'Sin proyecto'];

  const category = library.categories.find(c => c._id === project.categoryId);

  return category ? [category.label, project.title] : [project.title];
};

/** "02 · Versiones de una foto" in the Figma file. */
export const VersionsPage = ({ photo, library, onBack, setLibrary, onDelete }: Props) => {
  const [data, setData] = useState<PhotoVersions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<'regenerate' | 'generate' | 'replace' | null>(null);
  const [watermark, setWatermark] = useState<WatermarkSettings | null>(null);

  const load = useCallback(async () => {
    setError(null);

    try {
      const result = await api.getVersions(photo._id);

      setData(result);
      setPreview(
        current =>
          current ??
          result.versions.find(v => v.name === 'lina_thumb' && v.needed)?.name ??
          result.versions.find(v => v.needed)?.name ??
          ORIGINAL,
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }, [photo._id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let current = true;

    // Only for the label over the preview: without it the label is simply not shown.
    api
      .getSettings()
      .then(settings => current && setWatermark(settings.watermark))
      .catch(() => undefined);

    return () => {
      current = false;
    };
  }, []);

  const action = async (kind: 'regenerate' | 'generate' | 'replace') => {
    setBusy(kind);
    setError(null);

    try {
      if (kind === 'replace') {
        const next = await api.uploadFileFor(photo._id);

        if (next) {
          setLibrary(next);
          await load();
        }
      } else setData(await api.regenerate(photo._id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const generated = data?.versions.filter(v => v.needed && v.generated).length ?? 0;
  const needed = data?.versions.filter(v => v.needed).length ?? 0;
  const crumbs = placeOf(photo, library);

  return (
    <main className='flex min-w-0 flex-1 flex-col gap-[1.125rem] overflow-y-auto px-8 pt-[1.375rem] pb-6'>
      <nav aria-label='Ruta' className='flex items-center gap-1.5 text-xs'>
        {crumbs.map(crumb => (
          <Fragment key={crumb}>
            <button
              type='button'
              onClick={onBack}
              title='Volver a la biblioteca'
              className='text-smoke transition-colors hover:text-foreground'
            >
              {crumb}
            </button>
            <LuChevronRight aria-hidden className='size-3 text-smoke' />
          </Fragment>
        ))}
        <span aria-current='page' className='font-code text-ash'>
          {photo.file}
        </span>
      </nav>
      <div className='flex flex-wrap items-center gap-2.5'>
        <div className='flex min-w-0 flex-1 flex-col gap-1.5'>
          <div className='flex flex-wrap items-baseline gap-x-3'>
            <h1 className='font-title text-[2rem] leading-tight font-extrabold tracking-[-0.02em]'>{photo.title}</h1>
            {photo.region && (
              <span className='font-serif text-[1.625rem] leading-tight italic'>
                <span className='text-gold'>{photo.region}</span>
              </span>
            )}
          </div>
          <div className='flex items-center gap-3.5 text-xs'>
            <StatusBadge status={photo.status} changed={photo.changed} />
            {data && (
              <span className='font-code text-smoke'>
                Subida el {formatDay(data.original.uploadedAt)} · {generated} de {needed} versiones listas
              </span>
            )}
          </div>
        </div>
        <Button variant='text' color='alert' size='small' disabled={busy !== null} onClick={() => onDelete(photo)}>
          <LuTrash2 /> Eliminar foto
        </Button>
        <Button
          variant='outlined'
          color='primary'
          size='small'
          isLoading={busy === 'replace'}
          disabled={busy !== null && busy !== 'replace'}
          onClick={() => void action('replace')}
        >
          <LuFileUp /> Reemplazar archivo
        </Button>
        <Button
          variant='outlined'
          color='primary'
          size='small'
          isLoading={busy === 'regenerate'}
          disabled={busy !== null && busy !== 'regenerate'}
          onClick={() => void action('regenerate')}
        >
          <LuRefreshCw /> Regenerar versiones
        </Button>
      </div>
      {error && (
        <Typography variant='label' noPadding className='text-coral'>
          {error}
        </Typography>
      )}
      <div className='flex min-h-0 items-start gap-7'>
        <VersionPreview
          data={data}
          preview={preview ?? ORIGINAL}
          setPreview={setPreview}
          alt={photo.description}
          watermark={watermark}
        />
        <VersionsTable
          data={data}
          watermarked={photo.watermark}
          preview={preview ?? ORIGINAL}
          setPreview={setPreview}
          onGenerate={() => void action('generate')}
          isGenerating={busy === 'generate'}
          disabled={busy !== null}
        />
      </div>
    </main>
  );
};
