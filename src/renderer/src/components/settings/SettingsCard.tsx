import type { ReactNode } from 'react';

import { Typography } from 'polpo/components';
import { cn } from 'polpo/helpers';

import type { IconType } from 'react-icons';

type Props = {
  /** Anchor the settings menu scrolls to. */
  id: string;
  icon: IconType;
  title: string;
  subtitle: string;
  status?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A card of "04 · Configuración": gold icon on a raised tile, title, muted subtitle and an optional status pill. */
export const SettingsCard = ({ id, icon: Icon, title, subtitle, status, className, children }: Props) => (
  <section
    id={id}
    aria-labelledby={`${id}-title`}
    className={cn(
      'flex scroll-mt-6 flex-col gap-3.5 rounded-[0.625rem] border border-border bg-background-paper p-5',
      className,
    )}
  >
    <div className='flex items-center gap-2.5'>
      <span className='flex shrink-0 items-center rounded-lg bg-raised p-2 text-gold'>
        <Icon className='size-4' />
      </span>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <Typography id={`${id}-title`} variant='header4' noPadding className='font-semibold'>
          {title}
        </Typography>
        <span className='t-caption text-smoke'>{subtitle}</span>
      </div>
      {status}
    </div>
    {children}
  </section>
);

/** A read-only value boxed like a form field (Figma "Campo"), for things the app shows but does not edit here. */
export const ReadOnlyField = ({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) => (
  <div className='flex flex-col gap-1.5'>
    <span className='t-small font-medium text-ash'>{label}</span>
    <div
      className={cn(
        'truncate rounded-md border border-border bg-background px-2.5 py-2 t-label text-foreground',
        mono && 'font-code',
      )}
    >
      {value}
    </div>
  </div>
);
