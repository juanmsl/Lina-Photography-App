import { cn } from 'polpo/helpers';
import { LuArrowLeft } from 'react-icons/lu';

import type { IconType } from 'react-icons';

export type SettingsSection = { id: string; label: string; icon: IconType };

type Props = {
  sections: Array<SettingsSection>;
  active: string;
  onSelect: (id: string) => void;
  /** "Volver a la biblioteca"; hidden when there is no library to go back to yet. */
  onBack?: () => void;
};

/** The settings menu of "04 · Configuración": back link, sections (each scrolls to its card) and a note on secrets. */
export const SettingsNav = ({ sections, active, onSelect, onBack }: Props) => (
  <nav
    aria-label='Configuración'
    className='flex w-60 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-background-paper px-3 pt-[1.125rem] pb-4'
  >
    {onBack && (
      <button
        type='button'
        onClick={onBack}
        className='flex items-center gap-2 rounded-md px-2.5 pt-1.5 pb-3.5 text-left t-caption text-ash transition-colors hover:text-foreground'
      >
        <LuArrowLeft className='size-3.5' /> Volver a la biblioteca
      </button>
    )}
    <span className='eyebrow px-2.5 pt-2 pb-1.5'>Configuración</span>
    {sections.map(({ id, label, icon: Icon }) => {
      const current = id === active;

      return (
        <a
          key={id}
          href={`#${id}`}
          aria-current={current ? 'location' : undefined}
          onClick={e => {
            e.preventDefault();
            onSelect(id);
          }}
          className={cn(
            'flex items-center gap-2.5 rounded-md px-2.5 py-2 t-label font-medium transition-colors hover:bg-raised',
            current ? 'bg-raised text-foreground' : 'text-ash',
          )}
        >
          <Icon className={cn('size-[0.9375rem] shrink-0', current ? 'text-gold' : 'text-ash')} />
          <span className='min-w-0 flex-1 truncate'>{label}</span>
        </a>
      );
    })}
    <div className='flex-1' />
    <p className='px-0.5 t-small text-smoke'>
      Revelado 0.1 · los secretos se guardan en el Llavero del sistema, nunca en archivos
    </p>
  </nav>
);
