import type { ReactNode } from 'react';

import { cn } from 'polpo/helpers';
import { LuChevronRight } from 'react-icons/lu';

/** Figma "Chip" (Activo / Inactivo): filters in 01 and services in 11. */
export const Chip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type='button'
    aria-pressed={active}
    onClick={onClick}
    className={cn(
      'shrink-0 rounded-full border px-[0.6875rem] py-[0.3125rem] t-caption font-medium whitespace-nowrap transition-colors',
      active ? 'border-border bg-raised text-foreground' : 'border-transparent text-ash hover:text-foreground',
    )}
  >
    {children}
  </button>
);

/** "Presupuestos › Todos". */
export const Breadcrumb = ({ items }: { items: Array<string> }) => (
  <nav aria-label='Ruta' className='flex items-center gap-1.5 t-caption text-smoke'>
    {items.map((item, index) => (
      <span key={item} className='flex items-center gap-1.5'>
        {index > 0 && <LuChevronRight className='size-3' />}
        {item}
      </span>
    ))}
  </nav>
);

/** Bricolage title and its Instrument Serif voice in gold ("Presupuestos 12 en total"). */
export const PageTitle = ({ title, voice, children }: { title: string; voice: string; children?: ReactNode }) => (
  <div className='flex items-center gap-4'>
    <h1 className='flex min-w-0 flex-1 items-baseline gap-3 whitespace-nowrap'>
      <span className='font-title text-[2.25rem] leading-none font-extrabold tracking-[-0.02em]'>{title}</span>
      <span className='truncate font-serif text-[2rem] leading-none text-gold italic'>{voice}</span>
    </h1>
    {children}
  </div>
);

/** A label and a value on one line of the inspector, with a rule under it except the last. */
export const InfoRow = ({
  label,
  value,
  strong = false,
  bright = false,
}: {
  label: string;
  value: ReactNode;
  /** The value in Hanken semibold (the price). */
  strong?: boolean;
  /** The label in the text colour too ("Precio sugerido"). */
  bright?: boolean;
}) => (
  <div className='flex items-baseline justify-between gap-3 border-b border-border py-2 last:border-b-0'>
    <span className={cn('shrink-0 t-caption', bright ? 'text-foreground' : 'text-ash')}>{label}</span>
    <span
      className={cn(
        'truncate text-right',
        strong ? 't-label font-semibold text-foreground' : 'font-code t-small text-ash',
      )}
    >
      {value}
    </span>
  </div>
);

export const InfoSection = ({ label, children }: { label: string; children: ReactNode }) => (
  <section className='flex flex-col'>
    <span className='eyebrow'>{label}</span>
    {children}
  </section>
);
