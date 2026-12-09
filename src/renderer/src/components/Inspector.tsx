import { Button, Input, Select, Switch, Textarea, Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useState, type ReactNode } from 'react';
import { FormProvider, useForm, type FieldValues } from 'react-hook-form';
import { LuDroplet, LuFileUp, LuLayers, LuLock, LuSave, LuTrash2, LuX } from 'react-icons/lu';

import { useChangedFields } from '../use-changed-fields';

import { PhotoPlace } from './PhotoPlace';
import { Segmented } from './Segmented';
import { ShotFacts } from './ShotFacts';
import { StatusBadge } from './StatusBadge';

import type { Category, EditTarget, Library, Photo, Project } from '../../../shared/api';
import type { IconType } from 'react-icons';

/** Where the inspected photo is in the selection ("1 de 3"), when several are selected. */
type Position = { index: number; total: number } | null;

type Save = (target: EditTarget) => Promise<void>;

type PhotoActions = {
  onOpenVersions: (photo: Photo) => void;
  onUploadFile: (photo: Photo) => Promise<void>;
  onDelete: (photo: Photo) => void;
  onLibrary: (library: Library) => void;
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className='flex flex-col gap-3'>
    <span className='eyebrow'>{title}</span>
    {children}
  </section>
);

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className='flex items-baseline justify-between gap-3'>
    <span className='t-label text-ash'>{label}</span>
    <span className='truncate font-code t-small text-foreground'>{value}</span>
  </div>
);

/**
 * A form that saves only the fields that changed (see useChangedFields). `toPatch` turns the dirty
 * values into the change for Sanity; the form resets to the saved values.
 */
const EditForm = <T extends FieldValues>({
  defaultValues,
  onSubmit,
  children,
}: {
  defaultValues: T;
  onSubmit: (changed: Partial<T>) => Promise<void>;
  children: ReactNode;
}) => {
  const methods = useForm<T>({ defaultValues: defaultValues as never });
  const [error, setError] = useState<string | null>(null);
  const { isSubmitting } = methods.formState;
  const { isDirty, changed: changedFields } = useChangedFields(methods);

  const submit = methods.handleSubmit(async values => {
    setError(null);

    const changed = Object.fromEntries(
      changedFields.map(name => [name, typeof values[name] === 'string' ? values[name].trim() : values[name]]),
    ) as Partial<T>;

    try {
      await onSubmit(changed);
      methods.reset(values);
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <FormProvider {...methods}>
      <form onSubmit={submit} className='flex flex-col gap-4'>
        {children}
        {error && (
          <Typography variant='small' className='text-alert-500'>
            {error}
          </Typography>
        )}
        <div className='flex gap-2'>
          <Button type='submit' color='primary' size='small' disabled={!isDirty} isLoading={isSubmitting}>
            <LuSave /> Guardar en Sanity
          </Button>
          <Button
            color='primary'
            type='button'
            variant='text'
            size='small'
            disabled={!isDirty}
            onClick={() => methods.reset()}
          >
            Descartar
          </Button>
        </div>
      </form>
    </FormProvider>
  );
};

const required = {
  required: 'No puede quedar vacío',
  validate: (v: string) => v.trim() !== '' || 'No puede quedar vacío',
};

/** A row of the Cloudinary section (Figma 01): icon, label and a value on the right. */
const Row = ({ icon: Icon, label, children }: { icon: IconType; label: string; children: ReactNode }) => (
  <div className='flex items-center gap-2'>
    <Icon className='size-3.5 shrink-0 text-ash' />
    <span className='min-w-0 flex-1 t-caption text-ash'>{label}</span>
    {children}
  </div>
);

const PhotoInspector = ({
  photo,
  library,
  onSave,
  onOpenVersions,
  onUploadFile,
  onDelete,
  onLibrary,
  viewed,
  position,
  onCloseSelection,
}: {
  photo: Photo;
  library: Library;
  viewed: Project | null;
  onSave: Save;
  position: Position;
  onCloseSelection: () => void;
} & PhotoActions) => {
  const [busy, setBusy] = useState<'upload' | 'watermark' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: 'upload' | 'watermark', action: () => Promise<void>) => {
    setBusy(kind);
    setError(null);

    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const uploaded = photo.status === 'uploaded';
  const versions = photo.watermark ? 6 : 1;

  return (
    <>
      <div className='flex items-center gap-2'>
        <span className='min-w-0 flex-1 truncate font-code t-label font-medium text-foreground'>{photo.file}</span>
        {position && (
          <span className='font-code t-small text-smoke'>
            {position.index + 1} de {position.total}
          </span>
        )}
        <button
          type='button'
          onClick={onCloseSelection}
          aria-label='Cerrar'
          title='Quitar la selección'
          className='text-ash transition-colors hover:text-foreground'
        >
          <LuX className='size-4' />
        </button>
      </div>
      <div className='relative h-[14.375rem] w-full shrink-0 overflow-hidden rounded-md bg-raised'>
        {photo.previewUrl ? (
          <img src={photo.previewUrl} alt={photo.description} draggable={false} className='size-full object-cover' />
        ) : (
          <div className='flex size-full items-center justify-center p-6 text-center t-small text-smoke'>
            Todavía no está en Cloudinary
          </div>
        )}
        <div className='absolute bottom-2.5 left-2.5'>
          <StatusBadge status={photo.status} changed={photo.changed} />
        </div>
      </div>
      <PhotoPlace photo={photo} library={library} viewed={viewed} onLibrary={onLibrary} />
      <Section title='Datos para el sitio'>
        <EditForm
          defaultValues={{
            title: photo.title,
            description: photo.description,
            region: photo.region ?? '',
            altitude: photo.altitude ?? '',
            provisional: photo.provisional,
          }}
          onSubmit={patch => onSave({ type: 'photo', id: photo._id, patch })}
        >
          <Input.Controller name='title' label='Título' rules={required} />
          <Textarea.Controller name='description' label='Descripción (alt)' rows={3} rules={required} />
          <div className='grid grid-cols-[1fr_7rem] gap-3'>
            <Input.Controller name='region' label='Lugar' placeholder='Puerto Nariño, Amazonas' />
            <Input.Controller name='altitude' label='Altitud' placeholder='80m' />
          </div>
          <Switch.Controller name='provisional' label='Foto provisional' color='accent' size='small' />
        </EditForm>
      </Section>
      <ShotFacts
        shot={{ camera: photo.camera, latitude: photo.latitude, longitude: photo.longitude }}
        empty='Sin datos de cámara en Sanity.'
      />
      <Section title='Cloudinary'>
        <Row icon={LuLock} label='Original'>
          <span className='font-code t-small text-foreground'>
            {uploaded ? 'autenticado · sin URL pública' : 'sin archivo'}
          </span>
        </Row>
        <Row icon={LuLayers} label='Versiones'>
          <span
            className={cn(
              'font-code t-small',
              !uploaded ? 'text-smoke' : photo.changed ? 'text-gold' : 'text-foreground',
            )}
          >
            {!uploaded
              ? 'sin generar'
              : photo.changed
                ? 'por regenerar'
                : photo.watermark
                  ? `${versions} con marca`
                  : 'solo lina_page'}
          </span>
        </Row>
        <Row icon={LuDroplet} label='Marca de agua'>
          <Segmented
            label='Marca de agua'
            options={[
              ['on', 'Con marca'],
              ['off', 'Sin marca'],
            ]}
            value={photo.watermark ? 'on' : 'off'}
            disabled={busy === 'watermark'}
            onChange={value =>
              void run('watermark', () =>
                onSave({ type: 'photo', id: photo._id, patch: { watermark: value === 'on' } }),
              )
            }
          />
        </Row>
        <span className='t-small text-smoke'>
          Si la cambias, la foto queda en “Cambió” hasta regenerar sus versiones.
        </span>
      </Section>
      {uploaded ? (
        <Button
          color='primary'
          variant='outlined'
          size='small'
          className='w-full'
          onClick={() => onOpenVersions(photo)}
        >
          <LuLayers /> Ver versiones
        </Button>
      ) : (
        <Button
          color='primary'
          size='small'
          className='w-full'
          isLoading={busy === 'upload'}
          onClick={() => void run('upload', () => onUploadFile(photo))}
        >
          <LuFileUp /> Subir archivo
        </Button>
      )}
      {error && (
        <Typography variant='small' className='text-alert-500'>
          {error}
        </Typography>
      )}
      <div className='border-t border-border pt-3.5'>
        <Button color='alert' variant='text' size='small' className='w-full' onClick={() => onDelete(photo)}>
          <LuTrash2 /> Eliminar foto
        </Button>
      </div>
    </>
  );
};

const ProjectInspector = ({ project, library, onSave }: { project: Project; library: Library; onSave: Save }) => {
  const labels = library.categories.map(c => c.label);
  const labelOf = (id: string) => library.categories.find(c => c._id === id)?.label ?? null;

  return (
    <>
      <Typography variant='header3' noPadding className='font-title font-extrabold'>
        Proyecto
      </Typography>
      <EditForm
        defaultValues={{
          title: project.title,
          subtitle: project.subtitle,
          summary: project.summary,
          category: labelOf(project.categoryId),
        }}
        onSubmit={({ category, ...rest }) =>
          onSave({
            type: 'project',
            id: project._id,
            patch: {
              ...rest,
              ...(category !== undefined && {
                categoryId: library.categories.find(c => c.label === category)?._id,
              }),
            },
          })
        }
      >
        <Input.Controller name='title' label='Título' rules={required} />
        <Input.Controller name='subtitle' label='Subtítulo' rules={required} />
        <Select.Controller
          name='category'
          label='Categoría'
          options={labels}
          rules={{ required: 'Elige una categoría' }}
        />
        <Textarea.Controller name='summary' label='Resumen' rows={4} rules={required} />
      </EditForm>
      <Section title='En el sitio'>
        <Fact label='Dirección' value={`/proyectos/${project.slug}`} />
        <Fact label='Fotos' value={String(project.photoKeys.length)} />
      </Section>
    </>
  );
};

const CategoryInspector = ({ category, onSave }: { category: Category; onSave: Save }) => (
  <>
    <Typography variant='header3' noPadding className='font-title font-extrabold'>
      Categoría
    </Typography>
    <EditForm
      defaultValues={{
        label: category.label,
        title: category.title,
        voice: category.voice,
        intro: category.intro ?? '',
      }}
      onSubmit={patch => onSave({ type: 'category', id: category._id, patch })}
    >
      <Input.Controller name='label' label='Nombre corto (chips)' rules={required} />
      <div className='grid grid-cols-2 gap-3'>
        <Input.Controller name='title' label='Título' rules={required} />
        <Input.Controller name='voice' label='Segunda voz' rules={required} />
      </div>
      <Textarea.Controller name='intro' label='Introducción (opcional)' rows={3} />
    </EditForm>
    <Section title='En el sitio'>
      <Fact label='Dirección' value={`/categorias/${category.slug}`} />
    </Section>
  </>
);

type Props = {
  library: Library;
  photo: Photo | null;
  project: Project | null;
  category: Category | null;
  onSave: Save;
  position: Position;
  onCloseSelection: () => void;
} & PhotoActions;

/**
 * Right panel: the selected photo, or else the project or category being
 * viewed. Remounted with a `key` per document, so each form starts from the
 * saved values.
 */
export const Inspector = ({
  library,
  photo,
  project,
  category,
  onSave,
  onOpenVersions,
  onUploadFile,
  onDelete,
  onLibrary,
  position,
  onCloseSelection,
}: Props) => {
  const content = photo ? (
    <PhotoInspector
      key={photo._id}
      photo={photo}
      library={library}
      onSave={onSave}
      onOpenVersions={onOpenVersions}
      onUploadFile={onUploadFile}
      onDelete={onDelete}
      onLibrary={onLibrary}
      viewed={project}
      position={position}
      onCloseSelection={onCloseSelection}
    />
  ) : project ? (
    <ProjectInspector key={project._id} project={project} library={library} onSave={onSave} />
  ) : category ? (
    <CategoryInspector key={category._id} category={category} onSave={onSave} />
  ) : (
    <Typography variant='label' className='text-smoke'>
      Elige una foto para ver y editar sus datos.
    </Typography>
  );

  return (
    <aside
      aria-label='Detalles'
      className='flex w-[21.25rem] shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-background-paper px-5 pt-4 pb-5'
    >
      {content}
    </aside>
  );
};
