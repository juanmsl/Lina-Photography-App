import { Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useEffect, useState, type ReactNode } from 'react';
import { LuChevronDown, LuCloudUpload, LuFolderOpen, LuImages, LuInbox, LuPlus } from 'react-icons/lu';

import { assignedKeys, type View } from '../status';

import type { Library, PlanUsage } from '../../../shared/api';
import type { IconType } from 'react-icons';

type Props = {
  library: Library | null;
  inboxCount: number;
  view: View;
  setView: (view: View) => void;
  usage: PlanUsage | null;
  onNewCategory: () => void;
  /** Opens "Nuevo proyecto" in the category being viewed (or the project's), if any. */
  onNewProject: (categoryId: string | null) => void;
};

const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

/** "Uso del plan" (Figma 01): Cloudinary credits this cycle and what the library holds. */
const Usage = ({ usage, photos }: { usage: PlanUsage; photos: number }) => {
  const share = usage.credits ? Math.min(1, usage.credits.used / usage.credits.limit) : 0;

  return (
    <div className='mt-auto flex flex-col gap-2 rounded-lg border border-border bg-ink p-3'>
      <div className='flex items-center gap-1.5'>
        <span className='flex-1 t-caption font-medium text-foreground'>Uso del plan</span>
        {usage.credits && (
          <span className='font-code t-small text-smoke'>
            {number.format(usage.credits.used)} / {number.format(usage.credits.limit)} créditos
          </span>
        )}
      </div>
      <div className='h-1 overflow-hidden rounded-sm bg-graphite'>
        <div className='h-full rounded-sm bg-gold' style={{ width: `${share * 100}%` }} />
      </div>
      <span className='font-code t-small text-smoke'>
        {photos} fotos · {usage.derived} versiones generadas
      </span>
    </div>
  );
};

const isActive = (a: View, b: View) => a.kind === b.kind && ('id' in a ? 'id' in b && a.id === b.id : true);

const Row = ({
  label,
  count,
  active,
  onClick,
  level,
  icon: Icon,
  badge,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  level: 'library' | 'category' | 'project';
  icon?: IconType;
  badge?: boolean;
}) => (
  <button
    type='button'
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={cn(
      'flex min-h-8 w-full items-center gap-2 rounded-md py-[0.4375rem] pr-2.5 text-left transition-colors hover:bg-raised',
      // Categories leave room for their caret, a button of its own (see Category).
      level === 'project' ? 'pl-[2.125rem]' : level === 'category' ? 'pl-8' : 'pl-2.5',
      active && 'bg-raised',
    )}
  >
    {Icon && <Icon className={cn('size-[0.9375rem]', active ? 'text-foreground' : 'text-ash')} />}
    {level === 'project' && <span className={cn('h-3.5 w-0.5 rounded-full', active ? 'bg-gold' : 'bg-graphite')} />}
    <span
      className={cn(
        'min-w-0 flex-1 truncate t-label',
        level === 'category' ? 'font-semibold text-foreground' : active ? 'text-foreground' : 'text-ash',
        level === 'library' && 'font-medium',
        level === 'library' && !active && 'text-ash',
      )}
    >
      {label}
    </span>
    {badge && count > 0 ? (
      <span className='rounded-full bg-gold px-1.5 font-code text-[0.625rem] font-medium text-ink'>{count}</span>
    ) : (
      <span className={cn('font-code t-small', active ? 'text-gold' : 'text-smoke')}>{count}</span>
    )}
  </button>
);

/**
 * A category and its projects, as an accordion: the caret folds the projects away, the name opens the category.
 * Folding is kept for the session only.
 */
const Category = ({
  id,
  label,
  count,
  active,
  onOpen,
  open,
  onToggle,
  children,
}: {
  id: string;
  label: string;
  count: number;
  active: boolean;
  onOpen: () => void;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) => (
  <div className='flex flex-col'>
    <div className='relative'>
      <Row level='category' label={label} count={count} active={active} onClick={onOpen} />
      <button
        type='button'
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`category-${id}`}
        aria-label={open ? `Contraer ${label}` : `Expandir ${label}`}
        title={open ? 'Contraer' : 'Expandir'}
        className='absolute top-1/2 left-1.5 flex size-[1.375rem] -translate-y-1/2 items-center justify-center rounded text-smoke transition-colors hover:bg-graphite hover:text-foreground'
      >
        <LuChevronDown
          className={cn('size-3.5 transition-transform motion-reduce:transition-none', !open && '-rotate-90')}
        />
      </button>
    </div>
    <div
      id={`category-${id}`}
      inert={!open}
      className={cn(
        'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
        open ? 'grid-rows-[1fr] pt-0.5' : 'grid-rows-[0fr]',
      )}
    >
      <div className='flex min-h-0 flex-col gap-0.5 overflow-hidden'>{children}</div>
    </div>
  </div>
);

/** Library sections and the category → project tree, with the number of photos of each. */
export const Sidebar = ({ library, inboxCount, view, setView, usage, onNewCategory, onNewProject }: Props) => {
  const projects = library?.projects ?? [];
  const unassigned = library ? library.photos.length - assignedKeys(library).size : 0;
  const pending = library?.photos.filter(p => p.status === 'missing').length ?? 0;
  const viewedCategory =
    view.kind === 'category'
      ? view.id
      : view.kind === 'project'
        ? (projects.find(p => p._id === view.id)?.categoryId ?? null)
        : null;
  const categoryCount = (id: string) =>
    new Set(projects.filter(p => p.categoryId === id).flatMap(p => p.photoKeys)).size;
  const [folded, setFolded] = useState<Set<string>>(() => new Set());
  const unfold = (id: string) =>
    setFolded(current => (current.has(id) ? new Set([...current].filter(c => c !== id)) : current));
  const toggle = (id: string) =>
    setFolded(current => (current.has(id) ? new Set([...current].filter(c => c !== id)) : new Set([...current, id])));

  // The category of what is being viewed never stays folded (e.g. a project opened from elsewhere).
  useEffect(() => {
    if (viewedCategory) unfold(viewedCategory);
  }, [viewedCategory]);

  return (
    <nav
      aria-label='Biblioteca'
      className='flex w-65 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-background-paper px-3 pt-[1.125rem] pb-4'
    >
      <span className='eyebrow px-2.5 pt-3.5 pb-1.5'>Biblioteca</span>
      <Row
        level='library'
        icon={LuInbox}
        label='Sin organizar'
        count={inboxCount}
        badge
        active={isActive(view, { kind: 'inbox' })}
        onClick={() => setView({ kind: 'inbox' })}
      />
      <Row
        level='library'
        icon={LuImages}
        label='Todas las fotos'
        count={library?.photos.length ?? 0}
        active={isActive(view, { kind: 'all' })}
        onClick={() => setView({ kind: 'all' })}
      />
      <Row
        level='library'
        icon={LuCloudUpload}
        label='Pendientes de subir'
        count={pending}
        active={isActive(view, { kind: 'pending' })}
        onClick={() => setView({ kind: 'pending' })}
      />
      <Row
        level='library'
        icon={LuFolderOpen}
        label='Sin proyecto'
        count={unassigned}
        active={isActive(view, { kind: 'unassigned' })}
        onClick={() => setView({ kind: 'unassigned' })}
      />
      <div className='flex items-center px-2.5 pt-3.5 pb-1.5'>
        <span className='eyebrow flex-1'>Categorías</span>
        <button
          type='button'
          onClick={onNewCategory}
          disabled={!library}
          aria-label='Nueva categoría'
          title='Nueva categoría'
          className='text-ash transition-colors hover:text-foreground'
        >
          <LuPlus className='size-3.5' />
        </button>
      </div>
      {library?.categories.map(c => (
        <Category
          key={c._id}
          id={c._id}
          label={c.label}
          count={categoryCount(c._id)}
          active={isActive(view, { kind: 'category', id: c._id })}
          onOpen={() => setView({ kind: 'category', id: c._id })}
          open={!folded.has(c._id)}
          onToggle={() => toggle(c._id)}
        >
          {projects
            .filter(p => p.categoryId === c._id)
            .map(p => (
              <Row
                key={p._id}
                level='project'
                label={p.title}
                count={p.photoKeys.length}
                active={isActive(view, { kind: 'project', id: p._id })}
                onClick={() => setView({ kind: 'project', id: p._id })}
              />
            ))}
        </Category>
      ))}
      {library && library.categories.length === 0 && (
        <Typography variant='small' className='px-2.5 text-smoke'>
          No hay categorías en Sanity.
        </Typography>
      )}
      {library && library.categories.length > 0 && (
        <button
          type='button'
          onClick={() => onNewProject(viewedCategory)}
          className='flex items-center gap-1.5 py-2 pr-2.5 pl-[2.125rem] t-caption text-smoke transition-colors hover:text-foreground'
        >
          <LuPlus className='size-[0.8125rem]' /> Nuevo proyecto
        </button>
      )}
      {usage && library && <Usage usage={usage} photos={library.photos.length} />}
    </nav>
  );
};
