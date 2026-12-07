import { Badge, Button, Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useCallback, useEffect, useState } from 'react';
import { LuArrowLeft, LuCopy, LuFileUp, LuLock, LuRefreshCw, LuTrash2 } from 'react-icons/lu';

import { api } from '../api';

import type { Library, Photo, PhotoVersions } from '../../../shared/api';

type Props = {
  photo: Photo;
  onBack: () => void;
  setLibrary: (library: Library) => void;
  onDelete: (photo: Photo) => void;
};

const formatBytes = (bytes: number | null) =>
  bytes === null
    ? '—'
    : bytes >= 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
      : `${Math.round(bytes / 1024)} KB`;

/** "02 · Versiones de una foto" in the Figma file. */
export const VersionsPage = ({ photo, onBack, setLibrary, onDelete }: Props) => {
  const [data, setData] = useState<PhotoVersions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<'regenerate' | 'replace' | null>(null);
  const [copied, setCopied] = useState(false);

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
          null,
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }, [photo._id]);

  useEffect(() => {
    void load();
  }, [load]);

  const action = async (kind: 'regenerate' | 'replace') => {
    setBusy(kind);
    setError(null);

    try {
      if (kind === 'regenerate') setData(await api.regenerate(photo._id));
      else {
        const library = await api.uploadFileFor(photo._id);

        if (library) {
          setLibrary(library);
          await load();
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const copyUrls = async () => {
    const urls =
      data?.versions
        .filter(v => v.url)
        .map(v => `${v.name}: ${v.url}`)
        .join('\n') ?? '';

    await api.copyText(urls);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shown = data?.versions.find(v => v.name === preview) ?? null;
  const generated = data?.versions.filter(v => v.needed && v.generated).length ?? 0;
  const needed = data?.versions.filter(v => v.needed).length ?? 0;

  return (
    <main className='flex min-w-0 flex-1 flex-col gap-5 overflow-y-auto px-8 pt-5 pb-8'>
      <button
        type='button'
        onClick={onBack}
        className='flex w-fit items-center gap-1.5 t-label text-ash hover:text-foreground'
      >
        <LuArrowLeft className='size-3.5' /> Volver a la biblioteca
      </button>
      <div className='flex flex-wrap items-end gap-4'>
        <div className='flex flex-1 flex-col gap-2'>
          <div className='flex flex-wrap items-baseline gap-x-3'>
            <Typography variant='header1' noPadding className='font-title'>
              {photo.title}
            </Typography>
            {photo.region && (
              <Typography variant='header3' noPadding className='font-serif text-[1.6rem] text-gold italic'>
                {photo.region}
              </Typography>
            )}
          </div>
          <div className='flex items-center gap-3 font-code t-small text-smoke'>
            <span>{photo.file}</span>
            {data && (
              <span>
                {generated} de {needed} versiones listas · subida el{' '}
                {new Date(data.original.uploadedAt).toLocaleDateString('es-CO', { dateStyle: 'medium' })}
              </span>
            )}
          </div>
        </div>
        <Button
          variant='outlined'
          color='primary'
          size='small'
          isLoading={busy === 'replace'}
          onClick={() => void action('replace')}
        >
          <LuFileUp /> Reemplazar archivo
        </Button>
        <Button
          variant='outlined'
          color='primary'
          size='small'
          isLoading={busy === 'regenerate'}
          onClick={() => void action('regenerate')}
        >
          <LuRefreshCw /> Regenerar versiones
        </Button>
        <Button variant='text' color='alert' size='small' disabled={busy !== null} onClick={() => onDelete(photo)}>
          <LuTrash2 /> Eliminar foto
        </Button>
      </div>
      {error && (
        <Typography variant='label' className='text-coral'>
          {error}
        </Typography>
      )}
      <div className='grid min-h-0 grid-cols-[minmax(18rem,26rem)_1fr] gap-7'>
        <div className='flex flex-col gap-3'>
          <div className='flex flex-wrap gap-1 rounded-lg border border-border bg-background-paper p-1'>
            {data?.versions
              .filter(v => v.needed)
              .map(v => (
                <button
                  key={v.name}
                  type='button'
                  onClick={() => setPreview(v.name)}
                  className={cn(
                    'flex-1 rounded-md px-2 py-1.5 font-code t-small',
                    preview === v.name ? 'bg-raised text-foreground' : 'text-ash hover:text-foreground',
                  )}
                >
                  {v.name.replace('lina_', '')}
                </button>
              ))}
          </div>
          <div className='flex aspect-[4/5] items-center justify-center overflow-hidden rounded-lg bg-raised'>
            {shown?.url ? (
              <img
                key={shown.url}
                src={shown.url}
                alt={photo.description}
                draggable={false}
                className='size-full object-contain'
              />
            ) : (
              <Typography variant='small' className='text-smoke'>
                {data ? 'Sin vista previa' : 'Leyendo Cloudinary…'}
              </Typography>
            )}
          </div>
          {data && (
            <div className='flex flex-col gap-2 rounded-lg border border-border bg-background-paper p-4'>
              <div className='flex items-center gap-2 t-label'>
                <LuLock className='size-3.5 text-smoke' />
                <span className='flex-1 text-ash'>Original</span>
                <span className='font-code t-small'>authenticated · sin URL pública</span>
              </div>
              <div className='flex justify-between t-label'>
                <span className='text-ash'>public_id</span>
                <span className='font-code t-small'>{data.original.publicId}</span>
              </div>
              <div className='flex justify-between t-label'>
                <span className='text-ash'>Archivo</span>
                <span className='font-code t-small'>
                  {data.original.size} · {formatBytes(data.original.bytes)}
                </span>
              </div>
              {!data.original.matchesSanity && (
                <Typography variant='small' noPadding className='text-gold'>
                  El tamaño en Sanity no coincide con el archivo en Cloudinary: vuelve a subirlo para corregirlo.
                </Typography>
              )}
            </div>
          )}
        </div>
        <section className='flex flex-col overflow-hidden rounded-xl border border-border bg-background-paper'>
          <div className='flex items-start gap-3 p-4'>
            <div className='flex flex-1 flex-col gap-1'>
              <div className='flex items-baseline gap-2'>
                <Typography variant='header4' noPadding className='font-semibold'>
                  Versiones
                </Typography>
                <span className='font-serif text-[1.05rem] text-ash italic'>7 transformaciones con nombre</span>
              </div>
              <Typography variant='small' noPadding className='text-smoke'>
                Solo estas versiones se pueden entregar (Strict transformations).{' '}
                {photo.watermark
                  ? 'Esta foto lleva marca de agua: usa la escalera con marca y la vista ampliada.'
                  : 'Esta foto va sin marca de agua: solo existe lina_page.'}
              </Typography>
            </div>
            <Button variant='text' color='primary' size='small' disabled={!data} onClick={() => void copyUrls()}>
              <LuCopy /> {copied ? 'Copiadas' : 'Copiar URLs firmadas'}
            </Button>
          </div>
          <table className='w-full border-t border-border'>
            <thead>
              <tr className='bg-background/60 text-left'>
                {['Versión', 'Límite', 'Marca', 'Resultado', 'Peso', 'Estado'].map(h => (
                  <th key={h} className='eyebrow px-4 py-2 font-medium'>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.versions.map(v => (
                <tr
                  key={v.name}
                  onClick={() => v.needed && setPreview(v.name)}
                  className={cn(
                    'border-t border-border',
                    v.needed ? 'cursor-pointer hover:bg-raised/60' : 'opacity-45',
                    preview === v.name && 'bg-raised',
                  )}
                >
                  <td className='px-4 py-2.5'>
                    <div className='font-code t-label'>{v.name}</div>
                    <div className='t-small text-smoke'>{v.use}</div>
                  </td>
                  <td className='px-4 font-code t-small text-ash'>{v.limit}</td>
                  <td className={cn('px-4 t-small', v.watermark ? 'text-ash' : 'text-gold')}>
                    {v.watermark ? 'Sí' : 'No'}
                  </td>
                  <td className='px-4 font-code t-small'>{v.size}</td>
                  <td className='px-4 font-code t-small text-ash'>{formatBytes(v.bytes)}</td>
                  <td className='px-4'>
                    <Badge size='small' radius='full' color={v.generated ? 'active' : 'default'} className='font-code'>
                      {!v.needed ? 'No aplica' : v.generated ? 'Generada' : 'Pendiente'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
};
