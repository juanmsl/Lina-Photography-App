import { Button, Input, Select, Textarea, Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { LuCheck, LuCloudUpload, LuPlus, LuTrash2 } from 'react-icons/lu';

import { api } from '../api';
import { NewProjectDialog } from '../components/NewProjectDialog';
import { ShotFacts } from '../components/ShotFacts';
import { Pill } from '../components/StatusBadge';

import type { InboxItem, InboxPatch, Library, NewProject } from '../../../shared/api';

type Props = {
  inbox: Array<InboxItem>;
  setInbox: (inbox: Array<InboxItem>) => void;
  library: Library;
  setLibrary: (library: Library) => void;
};

const NO_PROJECT = 'Sin proyecto (ubicar después)';
const NEW_PREFIX = 'Nuevo: ';

/** A checkbox of "Al guardar" (Figma 03): gold box, label and a muted hint under it. */
const Option = ({
  label,
  hint,
  value,
  setValue,
  disabled,
}: {
  label: string;
  hint: ReactNode;
  value: boolean;
  setValue?: (value: boolean) => void;
  disabled?: boolean;
}) => (
  <button
    type='button'
    role='checkbox'
    aria-checked={value}
    disabled={disabled || !setValue}
    onClick={() => setValue?.(!value)}
    className='flex items-start gap-2.5 text-left disabled:cursor-default'
  >
    <span
      className={cn(
        'mt-px flex size-[1.125rem] shrink-0 items-center justify-center rounded-[0.3125rem] border-[1.5px] transition-colors',
        value ? 'border-gold bg-gold text-ink' : 'border-ash',
        disabled && 'opacity-60',
      )}
    >
      {value && <LuCheck className='size-3' strokeWidth={3} />}
    </span>
    <span className='flex flex-col gap-0.5'>
      <span className='t-label text-foreground'>{label}</span>
      <span className='t-small text-smoke'>{hint}</span>
    </span>
  </button>
);

/**
 * The Cloudinary file name as it is typed: lowercase words without accents, joined by single hyphens
 * ("Río Amazonas 2" → "rio-amazonas-2"). A trailing hyphen stays while typing so the next word can follow;
 * `final` drops it when the field loses focus.
 */
const fileName = (value: string, final = false) => {
  const name = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '');

  return final ? name.replace(/-+$/, '') : name;
};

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
        setValue={value => setName(fileName(value))}
        placeholder='rio-amazonas'
        onBlur={() => {
          const final = fileName(name, true);

          // An empty name keeps the one it had.
          if (!final) return setName(item.file.replace(/\.jpg$/, ''));

          setName(final);
          void onChange({ name: final });
        }}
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
      <ShotFacts shot={item.shot ?? {}} empty='El archivo no trae datos de cámara (EXIF).' />
    </div>
  );
};

/** "03 · Sin organizar" in the Figma file: imported photos waiting to be named, assigned and uploaded. */
export const InboxPage = ({ inbox, setInbox, library, setLibrary }: Props) => {
  const [selected, setSelected] = useState<Array<string>>([]);
  const [focused, setFocused] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [project, setProject] = useState<string | null>(null);
  // A project to create with the first photo that uploads ("+ Crear proyecto en …").
  const [newProject, setNewProject] = useState<NewProject | null>(null);
  const [creating, setCreating] = useState(false);
  const [toCloudinary, setToCloudinary] = useState(true);
  const [busy, setBusy] = useState<'import' | 'upload' | 'assign' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Keep the selection to items that still exist (uploaded ones leave the inbox).
  useEffect(() => {
    setSelected(list => list.filter(id => inbox.some(i => i.id === id)));
  }, [inbox]);

  const categoryOf = library.categories.find(c => c.label === category) ?? null;
  const inCategory = library.projects.filter(p => p.categoryId === categoryOf?._id);
  const projectOptions = [
    NO_PROJECT,
    ...inCategory.map(p => p.title),
    ...(newProject && newProject.categoryId === categoryOf?._id ? [`${NEW_PREFIX}${newProject.title}`] : []),
  ];
  const isNew = Boolean(project?.startsWith(NEW_PREFIX));
  const projectId = project && !isNew ? (inCategory.find(p => p.title === project)?._id ?? null) : null;
  const labelOf = (id: string | null | undefined) => {
    const p = library.projects.find(x => x._id === id);

    return p ? `${library.categories.find(c => c._id === p.categoryId)?.label ?? '—'} · ${p.title}` : null;
  };

  const focusedItem = inbox.find(i => i.id === focused) ?? null;
  const chosen = inbox.filter(i => selected.includes(i.id));
  const incomplete = chosen.filter(i => !i.title.trim() || !i.description.trim());
  const withoutMark = chosen.length > 0 && chosen.every(i => !i.watermark);
  const ready = chosen.length > 0 && project !== null;

  // Selecting a photo assigned with "Solo asignar" brings its place back.
  const showPlaceOf = (item: InboxItem) => {
    const assigned = library.projects.find(p => p._id === item.projectId);

    if (!assigned) return;

    setCategory(library.categories.find(c => c._id === assigned.categoryId)?.label ?? null);
    setProject(assigned.title);
  };

  const toggle = (id: string) => {
    const item = inbox.find(i => i.id === id);

    setFocused(id);

    if (item && !selected.includes(id) && selected.length === 0) showPlaceOf(item);

    setSelected(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]));
  };

  const run = async (kind: 'import' | 'upload' | 'assign', task: () => Promise<void>) => {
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
      const result = await api.uploadInbox(selected, projectId, isNew ? newProject : null);

      setInbox(result.inbox);
      setLibrary(result.library);

      if (isNew && !result.inbox.some(i => selected.includes(i.id))) {
        setNewProject(null);
        setProject(null);
      }
    });

  // Remembers the place on each photo, on this computer only: nothing goes to Sanity until it uploads.
  const assign = () =>
    run('assign', async () => {
      let next = inbox;

      for (const id of selected) next = await api.updateInboxItem(id, { projectId });

      setInbox(next);
      setMessage(null);
    });

  const save = async (id: string, patch: InboxPatch) => setInbox(await api.updateInboxItem(id, patch));

  const setWatermark = (watermark: boolean) =>
    run('assign', async () => {
      let next = inbox;

      for (const id of selected) next = await api.updateInboxItem(id, { watermark });

      setInbox(next);
    });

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
          Asigna cada foto a una categoría y a un proyecto. Al subirla se crean sus versiones en Cloudinary.
        </Typography>
        <div
          className={cn(
            'flex items-center gap-4 rounded-[0.625rem] border-[1.5px] border-dashed px-5 py-4 transition-colors',
            dragging ? 'border-gold bg-raised' : 'border-border bg-background-paper',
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
              JPG o PNG · se hace una copia web (JPEG de máximo 3000 px) y queda sin subir hasta que la asignes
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
              const place = labelOf(item.projectId);

              return (
                <button
                  key={item.id}
                  type='button'
                  onClick={() => toggle(item.id)}
                  aria-pressed={isSelected}
                  title={item.title || item.sourceName}
                  className='group flex min-w-0 flex-col gap-2 text-left'
                >
                  <div
                    className={cn(
                      'relative h-50 w-full overflow-hidden rounded-md border-2 bg-raised transition-colors',
                      isSelected ? 'border-gold' : 'border-transparent group-hover:border-graphite',
                    )}
                  >
                    <img src={item.thumb} alt='' draggable={false} className='size-full object-cover' />
                    <span
                      className={cn(
                        'absolute top-2 left-2 flex size-5 items-center justify-center rounded-[0.3125rem] border-[1.5px] shadow-[0_0_0_1px_rgba(10,10,11,0.5),0_1px_4px_rgba(0,0,0,0.4)]',
                        isSelected ? 'border-gold bg-gold text-ink' : 'border-bone bg-ink/55',
                      )}
                    >
                      {isSelected && <LuCheck className='size-3.5' strokeWidth={3} />}
                    </span>
                    <div className='absolute bottom-2 left-2'>
                      {item.error ? (
                        <Pill tone='alert'>Error al subir</Pill>
                      ) : item.title && item.description ? (
                        <Pill tone='muted'>Sin subir</Pill>
                      ) : (
                        <Pill tone='changed'>Faltan datos</Pill>
                      )}
                    </div>
                  </div>
                  <div className='flex min-w-0 flex-col gap-0.5 font-code'>
                    <span className='truncate t-caption font-medium text-foreground'>{item.file}</span>
                    <span className='truncate t-small text-smoke'>
                      {item.width} × {item.height} · {formatMb(item.bytes)}
                    </span>
                    {place && <span className='truncate t-small text-gold'>→ {place}</span>}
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
        className='flex w-[21.25rem] shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-background-paper px-5 pt-4 pb-5'
      >
        <div className='flex items-baseline gap-2'>
          <Typography variant='header3' noPadding className='font-title font-extrabold'>
            Asignar
          </Typography>
          <span className='font-serif text-[1.25rem] text-ash italic'>
            {chosen.length === 1 ? '1 foto' : `${chosen.length} fotos`}
          </span>
        </div>
        {chosen.length > 0 ? (
          <div className='flex flex-wrap gap-2'>
            {chosen.map(item => (
              <button
                key={item.id}
                type='button'
                onClick={() => setFocused(item.id)}
                aria-pressed={item.id === focused}
                title={`Editar ${item.file}`}
                className={cn(
                  'size-16 overflow-hidden rounded-md border-2 transition-colors',
                  item.id === focused ? 'border-gold' : 'border-transparent hover:border-graphite',
                )}
              >
                <img src={item.thumb} alt={item.file} draggable={false} className='size-full object-cover' />
              </button>
            ))}
          </div>
        ) : (
          <Typography variant='label' noPadding className='text-smoke'>
            Elige una o varias fotos.
          </Typography>
        )}
        <section className='flex flex-col gap-2.5'>
          <span className='eyebrow'>Ubicación</span>
          <Select
            name='inbox-category'
            label='Categoría'
            placeholder='Elige una categoría'
            options={library.categories.map(c => c.label)}
            value={category}
            setValue={value => {
              setCategory(value as string | null);
              setProject(null);
            }}
          />
          <Select
            name='inbox-project'
            label='Proyecto'
            placeholder={categoryOf ? 'Elige un proyecto' : 'Elige primero la categoría'}
            options={categoryOf ? projectOptions : [NO_PROJECT]}
            value={project}
            setValue={value => setProject(value as string | null)}
          />
          {categoryOf && (
            <button
              type='button'
              onClick={() => setCreating(true)}
              className='flex items-center gap-1.5 self-start t-caption text-gold transition-colors hover:text-bone'
            >
              <LuPlus className='size-3.5' /> Crear proyecto en {categoryOf.label}
            </button>
          )}
        </section>
        <section className='flex flex-col gap-3'>
          <span className='eyebrow'>Al guardar</span>
          <Option
            label='Subir a Cloudinary'
            hint={
              withoutMark ? 'Original autenticado + lina_page' : 'Original autenticado + 6 versiones con marca de agua'
            }
            value={toCloudinary}
            setValue={setToCloudinary}
          />
          <Option
            label='Añadir al final del proyecto'
            hint='Dos por fila · podrás reordenarlas después'
            value
            disabled
          />
          <Option
            label='Sin marca de agua'
            hint='Solo para retratos de Lina (lina_page)'
            value={withoutMark}
            setValue={value => void setWatermark(!value)}
            disabled={chosen.length === 0 || busy !== null}
          />
        </section>
        {focusedItem && selected.includes(focusedItem.id) && (
          <section className='flex flex-col gap-2.5'>
            <span className='eyebrow'>Datos para el sitio · {focusedItem.file}</span>
            {focusedItem.error && (
              <Typography variant='small' className='rounded-md border border-coral/40 p-2.5 text-coral'>
                {focusedItem.error}
              </Typography>
            )}
            <ItemEditor key={focusedItem.id} item={focusedItem} onChange={patch => save(focusedItem.id, patch)} />
          </section>
        )}
        <div className='flex-1' />
        <div className='sticky -bottom-5 -mx-5 flex flex-col gap-2.5 border-t border-border bg-background-paper px-5 pt-3 pb-5'>
          {toCloudinary && incomplete.length > 0 && (
            <Typography variant='small' noPadding className='text-gold'>
              Falta título o descripción en {incomplete.length === 1 ? '1 foto' : `${incomplete.length} fotos`}.
            </Typography>
          )}
          {toCloudinary && (
            <Button
              color='accent'
              fullWidth
              disabled={!ready || incomplete.length > 0 || busy !== null}
              isLoading={busy === 'upload'}
              onClick={() => void upload()}
            >
              <LuCloudUpload /> {chosen.length > 1 ? `Asignar y subir ${chosen.length}` : 'Asignar y subir'}
            </Button>
          )}
          <Button
            color='primary'
            variant='outlined'
            fullWidth
            disabled={!ready || isNew || busy !== null}
            isLoading={busy === 'assign'}
            title={isNew ? 'Un proyecto nuevo se crea al subir su primera foto' : undefined}
            onClick={() => void assign()}
          >
            Solo asignar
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
        </div>
      </aside>
      {creating && (
        <NewProjectDialog
          library={library}
          categoryId={categoryOf?._id ?? null}
          photos={null}
          onClose={() => setCreating(false)}
          onSubmit={async next => {
            setNewProject(next);
            setCategory(library.categories.find(c => c._id === next.categoryId)?.label ?? null);
            setProject(`${NEW_PREFIX}${next.title.trim()}`);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
};
