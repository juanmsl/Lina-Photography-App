import type { ReactNode } from 'react';

import { cn } from 'polpo/helpers';

/** Figma "Barra de acciones": the step's summary on the left and its buttons on the right, under the content. */
export const ActionBar = ({ title, detail, children }: { title: string; detail: string; children: ReactNode }) => (
  <div className='flex shrink-0 items-center gap-2.5 rounded-[0.625rem] border border-border bg-raised py-2.5 pr-2.5 pl-4'>
    <span className='min-w-0 shrink truncate t-label font-semibold text-foreground'>{title}</span>
    <span className='min-w-0 flex-1 truncate font-code t-small text-smoke'>{detail}</span>
    {children}
  </div>
);

/** A service's card colour (Figma "miniatura"), or the dashed empty box of "En blanco". */
export const ServiceSwatch = ({ gradient, className }: { gradient: [string, string] | null; className?: string }) =>
  gradient ? (
    <div
      className={cn('rounded-lg', className)}
      style={{ backgroundImage: `linear-gradient(to bottom, ${gradient[0]}, ${gradient[1]})` }}
    />
  ) : (
    <div className={cn('rounded-lg border border-dashed border-border bg-background', className)} />
  );

/** One setting of step 4 · Precio: its name and a hint on the left (230 px), the control on the right. */
export const SettingRow = ({ label, hint, children }: { label: string; hint: string; children: ReactNode }) => (
  <div className='flex items-center gap-5 border-b border-border py-[0.8125rem]'>
    <div className='flex w-[14.375rem] shrink-0 flex-col gap-0.5'>
      <span className='t-label font-medium text-foreground'>{label}</span>
      <span className='font-code t-small text-smoke'>{hint}</span>
    </div>
    <div className='flex min-w-0 flex-1 items-center gap-3'>{children}</div>
  </div>
);

/** The big number of an inspector ("PRECIO ESTIMADO", "COSTO DIRECTO", "PRECIO PARA LA PAREJA"). */
export const BigFigure = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className='flex flex-col gap-1 border-y border-border py-3'>
    <span className='eyebrow'>{label}</span>
    <span className='font-title text-[1.875rem] leading-tight font-extrabold tracking-[-0.01em] text-foreground'>
      {value}
    </span>
    {note && <span className='font-code t-small text-smoke'>{note}</span>}
  </div>
);
