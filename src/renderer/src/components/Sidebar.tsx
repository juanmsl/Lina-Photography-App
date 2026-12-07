import { Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { LuChevronDown, LuFolderOpen, LuImages, LuInbox } from 'react-icons/lu';

import { assignedKeys, type View } from '../status';

import type { Library } from '../../../shared/api';
import type { IconType } from 'react-icons';

type Props = { library: Library | null; inboxCount: number; view: View; setView: (view: View) => void };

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
      'flex w-full items-center gap-2 rounded-md py-1.5 pr-2.5 text-left transition-colors hover:bg-raised',
      level === 'project' ? 'pl-8' : 'pl-2.5',
      active && 'bg-raised',
    )}
  >
    {Icon && <Icon className={cn('size-4', active ? 'text-foreground' : 'text-ash')} />}
    {level === 'category' && <LuChevronDown className='size-3.5 text-smoke' />}
    {level === 'project' && <span className={cn('h-3.5 w-0.5 rounded-full', active ? 'bg-gold' : 'bg-graphite')} />}
    <span
      className={cn(
        'min-w-0 flex-1 truncate t-label',
        level === 'category' ? 'font-semibold text-foreground' : active ? 'text-foreground' : 'text-ash',
        level === 'library' && 'font-medium',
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

/** Library sections and the category → project tree, with the number of photos of each. */
export const Sidebar = ({ library, inboxCount, view, setView }: Props) => {
  const projects = library?.projects ?? [];
  const unassigned = library ? library.photos.length - assignedKeys(library).size : 0;
  const categoryCount = (id: string) =>
    new Set(projects.filter(p => p.categoryId === id).flatMap(p => p.photoKeys)).size;

  return (
    <nav
      aria-label='Biblioteca'
      className='flex w-64 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-background-paper px-3 py-4'
    >
      <span className='eyebrow px-2.5 pt-1 pb-1.5'>Biblioteca</span>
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
        icon={LuFolderOpen}
        label='Sin proyecto'
        count={unassigned}
        active={isActive(view, { kind: 'unassigned' })}
        onClick={() => setView({ kind: 'unassigned' })}
      />
      <span className='eyebrow px-2.5 pt-4 pb-1.5'>Categorías</span>
      {library?.categories.map(c => (
        <div key={c._id} className='flex flex-col gap-0.5'>
          <Row
            level='category'
            label={c.label}
            count={categoryCount(c._id)}
            active={isActive(view, { kind: 'category', id: c._id })}
            onClick={() => setView({ kind: 'category', id: c._id })}
          />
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
        </div>
      ))}
      {library && library.categories.length === 0 && (
        <Typography variant='small' className='px-2.5 text-smoke'>
          No hay categorías en Sanity.
        </Typography>
      )}
    </nav>
  );
};
