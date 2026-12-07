import type { ReactNode } from 'react';

import { cn } from 'polpo/helpers';

import { STATUS_LABEL } from '../status';

import type { PhotoStatus } from '../../../shared/api';

/** Tones of the Figma "Estado de foto" pill: ok (moss), muted, changed (gold), busy (prussian), alert (coral). */
export type Tone = 'ok' | 'muted' | 'changed' | 'busy' | 'alert' | 'idle';

const TONE: Record<Tone, string> = {
  ok: 'border-moss text-moss',
  muted: 'border-graphite text-ash',
  changed: 'border-gold text-gold',
  busy: 'border-prussian text-prussian',
  alert: 'border-coral text-coral',
  idle: 'border-ash text-bone',
};

/**
 * The status pill of the Figma file: ink fill, a 1px border and a dot in the
 * tone's color, Geist Mono 11px. Polpo's Badge has no outlined-with-dot
 * variant, so it is built here.
 */
export const Pill = ({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) => (
  <span
    className={cn(
      'inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-ink py-1 pr-[0.5625rem] pl-2 t-small font-code leading-none font-medium whitespace-nowrap',
      TONE[tone],
      className,
    )}
  >
    <span aria-hidden className='size-1.5 rounded-full bg-current' />
    {children}
  </span>
);

/** Whether a photo is in Cloudinary, has changed since its versions were made, or still has to be uploaded. */
export const StatusBadge = ({ status, changed = false }: { status: PhotoStatus; changed?: boolean }) =>
  changed && status === 'uploaded' ? (
    <Pill tone='changed'>Cambió</Pill>
  ) : (
    <Pill tone={status === 'uploaded' ? 'ok' : 'muted'}>{STATUS_LABEL[status]}</Pill>
  );
