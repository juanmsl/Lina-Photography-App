import { Button, Input, Select, Switch, Textarea, Typography } from 'polpo/components';
import { useState, type ReactNode } from 'react';
import { FormProvider, useForm, type FieldValues } from 'react-hook-form';
import { LuFileUp, LuLayers, LuLock, LuSave, LuTrash2 } from 'react-icons/lu';

import { useChangedFields } from '../use-changed-fields';

import { PhotoPlace } from './PhotoPlace';
import { ShotFacts } from './ShotFacts';
import { StatusBadge } from './StatusBadge';

import type { Category, EditTarget, Library, Photo, Project } from '../../../shared/api';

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

const PhotoInspector = ({
  photo,
  library,
  onSave,
  onOpenVersions,
  onUploadFile,
  onDelete,
  onLibrary,
  viewed,
}: { photo: Photo; library: Library; viewed: Project | null; onSave: Save } & PhotoActions) => {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const upload = async () => {
    setUploading(true);
    setUploadError(null);

    try {
      await onUploadFile(photo);
    } catch (e) {
      setUploadError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <div className='flex items-center gap-2'>
        <span className='min-w-0 flex-1 truncate font-code t-label font-medium'>{photo.file}</span>
        <StatusBadge status={photo.status} />
      </div>
      <div className='aspect-[4/3] w-full overflow-hidden rounded-md bg-raised'>
        {photo.previewUrl ? (
          <img src={photo.previewUrl} alt={photo.description} draggable={false} className='size-full object-cover' />
        ) : (
          <div className='flex size-full items-center justify-center p-6 text-center t-small text-smoke'>
            Todavía no está en Cloudinary
          </div>
        )}
      </div>
      <div className='flex gap-2'>
        {photo.status === 'uploaded' ? (
          <>
            <Button color='primary' variant='outlined' size='small' onClick={() => onOpenVersions(photo)}>
              <LuLayers /> Ver versiones
            </Button>
            <Button color='primary' variant='text' size='small' isLoading={uploading} onClick={() => void upload()}>
              <LuFileUp /> Reemplazar archivo
            </Button>
          </>
        ) : (
          <Button color='primary' size='small' isLoading={uploading} onClick={() => void upload()}>
            <LuFileUp /> Subir archivo
          </Button>
        )}
      </div>
      {uploadError && (
        <Typography variant='small' className='text-alert-500'>
          {uploadError}
        </Typography>
      )}
      <PhotoPlace photo={photo} library={library} viewed={viewed} onLibrary={onLibrary} />
      <Section title='Datos para el sitio'>
        <EditForm
          defaultValues={{
            title: photo.title,
            description: photo.description,
            region: photo.region ?? '',
            altitude: photo.altitude ?? '',
            watermark: photo.watermark,
            provisional: photo.provisional,
          }}
          onSubmit={patch => onSave({ type: 'photo', id: photo._id, patch })}
        >
          <Input.Controller name='title' label='Título' rules={required} />
          <Textarea.Controller name='description' label='Descripción (texto alternativo)' rows={3} rules={required} />
          <div className='grid grid-cols-[1fr_7rem] gap-3'>
            <Input.Controller name='region' label='Lugar' placeholder='Puerto Nariño, Amazonas' />
            <Input.Controller name='altitude' label='Altitud' placeholder='80m' />
          </div>
          <Switch.Controller name='watermark' label='Con marca de agua' color='accent' size='small' />
          <Switch.Controller name='provisional' label='Foto provisional' color='accent' size='small' />
        </EditForm>
      </Section>
      <ShotFacts
        shot={{ camera: photo.camera, latitude: photo.latitude, longitude: photo.longitude }}
        empty='Sin datos de cámara en Sanity.'
      />
      <Section title='Cloudinary'>
        <div className='flex flex-col gap-2'>
          <Fact label='Original' value='autenticado · sin URL pública' />
          <Fact label='Tamaño' value={`${photo.width} × ${photo.height}`} />
          <Fact label='Versiones' value={photo.watermark ? 'con marca (lina_tiny … lina_view)' : 'solo lina_page'} />
        </div>
        <Typography variant='small' className='flex items-center gap-1.5 text-smoke'>
          <LuLock className='size-3' /> Si cambias la marca de agua, hay que volver a generar las versiones de la foto.
        </Typography>
      </Section>
      <div className='mt-auto border-t border-border pt-4'>
        <Button color='alert' variant='text' size='small' onClick={() => onDelete(photo)}>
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
      className='flex w-[22rem] shrink-0 flex-col gap-5 overflow-y-auto border-l border-border bg-background-paper p-5'
    >
      {content}
    </aside>
  );
};
