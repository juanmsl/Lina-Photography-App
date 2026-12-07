import { Button, Input, Select, Switch, Textarea, Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useEffect, useState, type DragEvent } from 'react';
import { LuCheck, LuCloudUpload, LuTrash2 } from 'react-icons/lu';

import { api } from '../api';
import { ShotFacts } from '../components/ShotFacts';

import type { InboxItem, InboxPatch, Library } from '../../../shared/api';

type Props = {
  inbox: Array<InboxItem>;
  setInbox: (inbox: Array<InboxItem>) => void;
  library: Library;
  setLibrary: (library: Library) => void;
};

const NO_PROJECT = 'Sin proyecto (ubicar después)';

const formatMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

/** The fields of one imported photo, saved when each field loses focus. */
const ItemEditor = ({ item, onChange }: { item: InboxItem; onChange: (patch: InboxPatch) => Promise<void> }) => {
  const [name, setName] = useState(item.file.replace(/\.jpg$/, ''));
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [region, setRegion] = useState(item.region);

  return (
    <div className='flex flex-col gap-3'>
      <Input
        name='name'
        label='Nombre del archivo (en Cloudinary)'
        value={name}
        setValue={setName}
        onBlur={() => void onChange({ name })}
      />
      <Input
        name='title'
        label='Título'
        value={title}
        setValue={setTitle}
        placeholder='Corto, para el pie de foto'
        onBlur={() => void onChange({ title })}
      />
      <Textarea
        name='description'
        label='Descripción (texto alternativo)'
        rows={3}
        value={description}
        setValue={setDescription}
        placeholder='Lo que se ve en la foto'
        onBlur={() => void onChange({ description })}
      />
      <Input
        name='region'
        label='Lugar (opcional)'
        value={region}
        setValue={setRegion}
        onBlur={() => void onChange({ region })}
      />
      <Switch
        name='watermark'
        label='Con marca de agua'
        color='accent'
        size='small'
        value={item.watermark}
        setValue={watermark => void onChange({ watermark })}
      />
      <ShotFacts shot={item.shot ?? {}} empty='El archivo no trae datos de cámara (EXIF).' />
    </div>
  );
};

/** "03 · Sin organizar" in the Figma file: imported photos waiting to be named, assigned and uploaded. */
export const InboxPage = ({ inbox, setInbox, library, setLibrary }: Props) => {
  const [selected, setSelected] = useState<Array<string>>([]);
  const [focused, setFocused] = useState<string | null>(null);
  const [project, setProject] = useState<string | null>(null);
  const [busy, setBusy] = useState<'import' | 'upload' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Keep the selection to items that still exist (uploaded ones leave the inbox).
  useEffect(() => {
    setSelected(list => list.filter(id => inbox.some(i => i.id === id)));
  }, [inbox]);

  const projectOptions = [
    NO_PROJECT,
    ...library.projects.map(p => `${library.categories.find(c => c._id === p.categoryId)?.label ?? '—'} · ${p.title}`),
  ];
  const projectIdOf = (label: string | null) =>
    label && label !== NO_PROJECT ? (library.projects[projectOptions.indexOf(label) - 1]?._id ?? null) : null;

  const focusedItem = inbox.find(i => i.id === focused) ?? null;
  const chosen = inbox.filter(i => selected.includes(i.id));
  const incomplete = chosen.filter(i => !i.title.trim() || !i.description.trim());

  const toggle = (id: string) => {
    setFocused(id);
    setSelected(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]));
  };

  const run = async (kind: 'import' | 'upload', task: () => Promise<void>) => {
    setBusy(kind);
    setMessage(null);

    try {
      await task();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const afterImport = ({ inbox: next, skipped }: { inbox: Array<InboxItem>; skipped: Array<string> }) => {
    setInbox(next);

    if (skipped.length) setMessage(`No se importaron (solo JPG o PNG): ${skipped.join(', ')}`);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);

    const files = [...event.dataTransfer.files];

    if (files.length) void run('import', async () => afterImport(await api.importFiles(files)));
  };

  const upload = () =>
    run('upload', async () => {
      const result = await api.uploadInbox(selected, projectIdOf(project));

      setInbox(result.inbox);
      setLibrary(result.library);
    });

  const save = async (id: string, patch: InboxPatch) => setInbox(await api.updateInboxItem(id, patch));

  return (
    <div className='flex min-h-0 flex-1'>
      <main
        className='flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-8 pt-6 pb-8'
        onDragOver={event => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <div className='flex flex-wrap items-baseline gap-x-3'>
          <Typography variant='header1' noPadding className='font-title'>
            Sin organizar
          </Typography>
          <Typography variant='header3' noPadding className='font-serif text-[1.75rem] text-gold italic'>
            {inbox.length === 1 ? '1 foto nueva' : `${inbox.length} fotos nuevas`}
          </Typography>
        </div>
        <Typography variant='label' noPadding className='text-ash'>
          Ponle nombre, título y descripción a cada foto, elige su proyecto y súbela: se crean sus versiones en
          Cloudinary y la foto en Sanity.
        </Typography>
        <div
          className={cn(
            'flex items-center gap-4 rounded-xl border-[1.5px] border-dashed p-5 transition-colors',
            dragging ? 'border-gold bg-raised' : 'border-border bg-background-paper/60',
          )}
        >
          <span className='rounded-full bg-raised p-2.5 text-gold'>
            <LuCloudUpload className='size-5' />
          </span>
          <div className='flex flex-1 flex-col gap-0.5'>
            <Typography variant='label' noPadding className='font-semibold'>
              Suelta aquí las fotos de Lina
            </Typography>
            <Typography variant='small' noPadding className='text-smoke'>
              JPG o PNG. La app hace una copia web: JPEG de máximo 3000 px y menos de 10 MB.
            </Typography>
          </div>
          <Button
            variant='outlined'
            color='primary'
            size='small'
            isLoading={busy === 'import'}
            onClick={() => void run('import', async () => afterImport(await api.importPhotos()))}
          >
            Elegir archivos
          </Button>
        </div>
        {message && (
          <Typography variant='small' className='text-coral'>
            {message}
          </Typography>
        )}
        {inbox.length > 0 ? (
          <div className='grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-x-5 gap-y-6'>
            {inbox.map(item => {
              const isSelected = selected.includes(item.id);

              return (
                <button
                  key={item.id}
                  type='button'
                  onClick={() => toggle(item.id)}
                  aria-pressed={isSelected}
                  className='group flex min-w-0 flex-col gap-2 text-left'
                >
                  <div
                    className={cn(
                      'relative aspect-[4/5] w-full overflow-hidden rounded-md bg-raised outline-2 -outline-offset-2',
                      isSelected ? 'outline-gold' : 'outline-transparent group-hover:outline-graphite',
                    )}
                  >
                    <img src={item.thumb} alt='' draggable={false} className='size-full object-cover' />
                    <span
                      className={cn(
                        'absolute top-2.5 left-2.5 flex size-5 items-center justify-center rounded border-[1.5px]',
                        isSelected ? 'border-gold bg-gold text-ink' : 'border-bone/70 bg-ink/40',
                      )}
                    >
                      {isSelected && <LuCheck className='size-3.5' strokeWidth={3} />}
                    </span>
                    <span
                      className={cn(
                        'absolute bottom-2.5 left-2.5 rounded-full border bg-ink/80 px-2 py-0.5 font-code text-[0.6875rem]',
                        item.error ? 'border-coral/50 text-coral' : 'border-graphite text-ash',
                      )}
                    >
                      {item.error
                        ? 'Error al subir'
                        : item.title && item.description
                          ? 'Lista para subir'
                          : 'Faltan datos'}
                    </span>
                  </div>
                  <div className='flex min-w-0 flex-col gap-0.5'>
                    <span className='truncate t-label font-medium text-foreground'>
                      {item.title || item.sourceName}
                    </span>
                    <span className='truncate font-code t-small text-smoke'>
                      {item.file} · {item.width} × {item.height} · {formatMb(item.bytes)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className='flex flex-1 flex-col items-center justify-center gap-1 text-center'>
            <Typography variant='header4' noPadding>
              No hay fotos por organizar
            </Typography>
            <Typography variant='label' className='text-smoke'>
              Importa fotos con el botón o arrastrándolas a esta ventana.
            </Typography>
          </div>
        )}
      </main>
      <aside
        aria-label='Asignar'
        className='flex w-[22rem] shrink-0 flex-col gap-5 overflow-y-auto border-l border-border bg-background-paper p-5'
      >
        <div className='flex items-baseline gap-2'>
          <Typography variant='header3' noPadding className='font-title font-extrabold'>
            Asignar
          </Typography>
          <Typography variant='header4' noPadding className='font-serif text-[1.25rem] text-ash italic'>
            {chosen.length === 1 ? '1 foto' : `${chosen.length} fotos`}
          </Typography>
        </div>
        {focusedItem && selected.includes(focusedItem.id) ? (
          <>
            {focusedItem.error && (
              <Typography variant='small' className='rounded-md border border-coral/40 p-2.5 text-coral'>
                {focusedItem.error}
              </Typography>
            )}
            <ItemEditor key={focusedItem.id} item={focusedItem} onChange={patch => save(focusedItem.id, patch)} />
          </>
        ) : (
          <Typography variant='label' className='text-smoke'>
            Elige una o varias fotos. La última que elijas se edita aquí.
          </Typography>
        )}
        <div className='flex flex-col gap-3 border-t border-border pt-5'>
          <span className='eyebrow'>Ubicación</span>
          <Select
            name='project'
            label='Proyecto'
            placeholder='Elige un proyecto'
            options={projectOptions}
            value={project}
            setValue={value => setProject(value as string | null)}
          />
          <Typography variant='small' noPadding className='text-smoke'>
            Se agregan al final de la galería del proyecto, dos por fila. Si el proyecto no tiene portada, la primera
            foto lo será.
          </Typography>
        </div>
        <div className='flex-1' />
        {incomplete.length > 0 && (
          <Typography variant='small' className='text-gold'>
            Falta título o descripción en {incomplete.length === 1 ? '1 foto' : `${incomplete.length} fotos`}.
          </Typography>
        )}
        <Button
          color='primary'
          fullWidth
          disabled={chosen.length === 0 || incomplete.length > 0 || !project}
          isLoading={busy === 'upload'}
          onClick={() => void upload()}
        >
          <LuCloudUpload /> {chosen.length > 1 ? `Asignar y subir ${chosen.length}` : 'Asignar y subir'}
        </Button>
        <Button
          variant='text'
          color='alert'
          size='small'
          disabled={chosen.length === 0 || busy !== null}
          onClick={() => void api.removeInboxItems(selected).then(setInbox)}
        >
          <LuTrash2 /> Quitar de la lista
        </Button>
      </aside>
    </div>
  );
};
