import { cn } from 'polpo/helpers';

import { STATUS_LABEL, type QuoteStatus } from '../../../shared/quotes';

/** Dot colour of each status (Figma "Estado de presupuesto"); Vencido's dot is hollow. */
export const STATUS_DOT: Record<QuoteStatus, string> = {
  draft: 'bg-smoke',
  sent: 'bg-prussian',
  accepted: 'bg-gold',
  expired: 'border border-smoke',
};

const TEXT: Record<QuoteStatus, string> = {
  draft: 'text-smoke',
  sent: 'text-prussian',
  accepted: 'text-gold',
  expired: 'text-smoke',
};

/** Figma "Estado de presupuesto": a pill with a dot and the status in Geist Mono capitals. */
export const StatusPill = ({ status }: { status: QuoteStatus }) => (
  <span className='inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border py-1 pr-[0.5625rem] pl-2'>
    <span className={cn('size-1.5 rounded-full', STATUS_DOT[status])} />
    <span className={cn('font-code text-[0.625rem] font-medium tracking-[0.08em] uppercase', TEXT[status])}>
      {STATUS_LABEL[status]}
    </span>
  </span>
);
