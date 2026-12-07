import { Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useMemo, useState } from 'react';
import { LuArrowUpDown, LuChevronRight } from 'react-icons/lu';

import { GalleryOrder } from '../components/GalleryOrder';
import { Inspector } from '../components/Inspector';
import { PhotoCard } from '../components/PhotoCard';
import { photosOf, type View } from '../status';

import type { EditTarget, Library, Photo, PhotoStatus } from '../../../shared/api';

type Props = {
  library: Library;
  view: View;
  search: string;
  onSave: (target: EditTarget) => Promise<void>;
  onOpenVersions: (photo: Photo) => void;
  onUploadFile: (photo: Photo) => Promise<void>;
  onDelete: (photo: Photo) => void;
  onLibrary: (library: Library) => void;
};

type Filter = 'all' | PhotoStatus;

const FILTERS: Array<[Filter, string]> = [
  ['all', 'Todas'],
  ['uploaded', 'En Cloudinary'],
  ['missing', 'Sin subir'],
];

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** "01 · Organizar" in the Figma file: the photos of the selected view and the inspector. */
export const LibraryPage = ({
  library,
  view,
  search,
  onSave,
  onOpenVersions,
  onUploadFile,
  onDelete,
  onLibrary,
}: Props) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  // The project whose gallery is being reordered (it ends when the view changes).
  const [orderingId, setOrderingId] = useState<string | null>(null);

  const project = view.kind === 'project' ? (library.projects.find(p => p._id === view.id) ?? null) : null;
  const category =
    view.kind === 'category'
      ? (library.categories.find(c => c._id === view.id) ?? null)
      : project
        ? (library.categories.find(c => c._id === project.categoryId) ?? null)
        : null;

  const inView = useMemo(() => photosOf(library, view), [library, view]);
  const query = normalize(search.trim());
  // The counts follow the search, so the header and the tabs always describe what the grid can show.
  const matching = query
    ? inView.filter(p => normalize([p.title, p.file, p.region ?? '', p.description].join(' ')).includes(query))
    : inView;
  const shown = matching.filter(p => filter === 'all' || p.status === filter);
  const count = (status: PhotoStatus) => matching.filter(p => p.status === status).length;
  const selected = shown.find(p => p.key === selectedKey) ?? null;

  const [title, voice] =
    view.kind === 'all'
      ? ['Todas las fotos', 'del portafolio']
      : view.kind === 'unassigned'
        ? ['Sin proyecto', 'fotos por ubicar']
        : project
          ? [project.title, project.subtitle]
          : [category?.label ?? '', category ? `${category.title.toLowerCase()} ${category.voice}` : ''];

  return (
    <div className='flex min-h-0 flex-1'>
      <main className='flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-8 pt-6 pb-8'>
        {project && category && (
          <div className='flex items-center gap-1.5 t-label text-smoke'>
            {category.label} <LuChevronRight className='size-3' /> <span className='text-ash'>{project.title}</span>
          </div>
        )}
        <div className='flex flex-wrap items-baseline gap-x-3'>
          <Typography variant='header1' noPadding className='font-title'>
            {title}
          </Typography>
          <Typography variant='header3' noPadding className='font-serif text-[1.75rem] text-gold italic'>
            {voice}
          </Typography>
        </div>
        <div className='flex gap-5 font-code t-small'>
          <span className='text-ash'>
            {query ? `${matching.length} de ${inView.length} fotos` : `${inView.length} fotos`}
          </span>
          <span className='text-moss'>{count('uploaded')} en Cloudinary</span>
          <span className='text-ash'>{count('missing')} sin subir</span>
        </div>
        <div className='flex items-center gap-1.5 border-b border-border pb-3'>
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type='button'
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={cn(
                'rounded-full border px-3 py-1 t-small font-medium transition-colors',
                filter === value
                  ? 'border-border bg-raised text-foreground'
                  : 'border-transparent text-ash hover:text-foreground',
              )}
            >
              {label} · {value === 'all' ? matching.length : count(value)}
            </button>
          ))}
          {project && project.gallery.length > 0 && orderingId !== project._id && (
            <button
              type='button'
              onClick={() => {
                setSelectedKey(null);
                setOrderingId(project._id);
              }}
              className='ml-auto flex items-center gap-1.5 t-label text-ash transition-colors hover:text-foreground'
            >
              Orden del proyecto <LuArrowUpDown className='size-3.5' />
            </button>
          )}
        </div>
        {project && orderingId === project._id ? (
          <GalleryOrder
            key={project._id}
            project={project}
            library={library}
            onLibrary={onLibrary}
            onClose={() => setOrderingId(null)}
          />
        ) : shown.length ? (
          <div className='grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-x-5 gap-y-6'>
            {shown.map(photo => (
              <PhotoCard
                key={photo._id}
                photo={photo}
                selected={photo.key === selectedKey}
                onSelect={() => setSelectedKey(photo.key === selectedKey ? null : photo.key)}
              />
            ))}
          </div>
        ) : (
          <div className='flex flex-1 flex-col items-center justify-center gap-1 text-center'>
            <Typography variant='header4' noPadding>
              {query || filter !== 'all' ? 'Ninguna foto coincide' : 'No hay fotos aquí'}
            </Typography>
            <Typography variant='label' className='text-smoke'>
              {query || filter !== 'all'
                ? 'Cambia la búsqueda o el filtro.'
                : view.kind === 'unassigned'
                  ? 'Todas las fotos están en algún proyecto.'
                  : 'Este proyecto todavía no tiene fotos en Sanity.'}
            </Typography>
          </div>
        )}
      </main>
      <Inspector
        library={library}
        photo={selected}
        project={project}
        category={category}
        onSave={onSave}
        onOpenVersions={onOpenVersions}
        onUploadFile={onUploadFile}
        onDelete={onDelete}
        onLibrary={onLibrary}
      />
    </div>
  );
};
