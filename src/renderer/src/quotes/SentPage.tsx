import type { ReactNode } from 'react';

import { Button, Switch } from 'polpo/components';
import { LuCheck, LuFolder } from 'react-icons/lu';

import { FOLLOW_UP_DAYS, clientShortName, dayAfter, type QuoteView } from '../../../shared/quotes';

import { StatusPill } from './StatusPill';
import { formatMoment } from './format';

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className='flex items-center justify-between gap-6 border-b border-border px-[1.125rem] py-[0.6875rem] last:border-b-0'>
    <span className='shrink-0 t-caption text-ash'>{label}</span>
    <span className='min-w-0 truncate text-right font-code t-small text-foreground'>{children}</span>
  </div>
);

/** `Propuestas/Propuesta-2026-014-Ana-y-Luis.pdf`: the folder and the file, enough to find it. */
const shortPath = (path: string) => path.split('/').slice(-2).join('/');

const kilobytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

const day = (iso: string) => formatMoment(iso).replace(/, \d.*$/, '');

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** `2026-12-23` → `23 dic`. */
const shortDay = (date: string) => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

type Props = {
  quote: QuoteView;
  path: string;
  size: number;
  onReveal: () => void;
  onView: () => void;
  onBack: () => void;
  /** "Recordarme hacer seguimiento" on or off. */
  onFollowUp: (on: boolean) => void;
  error: string | null;
};

/**
 * Figma 09 · Propuesta enviada: after "Enviar propuesta" (email) or WhatsApp it says to whom; after "Descargar
 * PDF" it is "PDF listo" and says where it was saved. The quote is Enviado from now on, with its follow-up reminder.
 */
export const SentPage = ({ quote, path, size, onReveal, onView, onBack, onFollowUp, error }: Props) => {
  const sent = quote.sentVia === 'email' || quote.sentVia === 'whatsapp';
  const plural = quote.client.people.filter(person => person.firstName.trim()).length > 1;
  const reminderDay = quote.followUp ?? dayAfter(quote.sentAt ?? quote.updatedAt, FOLLOW_UP_DAYS);

  return (
    <main className='flex min-w-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-8 pb-10'>
      <div className='flex size-14 items-center justify-center rounded-full bg-gold text-ink'>
        <LuCheck className='size-6' />
      </div>
      <div className='flex flex-col items-center'>
        <h1 className='font-title text-[2.25rem] leading-tight font-extrabold tracking-[-0.02em] text-foreground'>
          {sent ? 'Propuesta enviada' : 'PDF listo'}
        </h1>
        <span className='font-serif text-[2rem] leading-tight text-gold italic'>
          {sent ? 'a' : 'para'} {clientShortName(quote.client)}
        </span>
      </div>
      <div className='w-[32.5rem] rounded-[0.625rem] border border-border bg-background-paper'>
        {sent && (
          <Row label='Enviada a'>
            {quote.sentVia === 'whatsapp' ? `WhatsApp${quote.sentTo ? ` · ${quote.sentTo}` : ''}` : quote.sentTo}
          </Row>
        )}
        <Row label='Cuándo'>{formatMoment(quote.activity.at(-1)?.at ?? quote.updatedAt)}</Row>
        <Row label='PDF guardado en'>{shortPath(path)}</Row>
        {!sent && <Row label='Tamaño'>{kilobytes(size)}</Row>}
        <div className='flex items-center justify-between gap-6 border-b border-border px-[1.125rem] py-2'>
          <span className='t-caption text-ash'>Estado</span>
          <StatusPill status={quote.status} />
        </div>
        <Row label='Vence'>{quote.expiresAt ? day(quote.expiresAt) : '—'}</Row>
      </div>
      {quote.status === 'sent' && (
        <label className='flex items-center gap-2.5 t-caption text-ash'>
          <Switch
            name='follow-up'
            aria-label='Recordarme hacer seguimiento'
            color='accent'
            size='small'
            value={quote.followUp !== null}
            setValue={on => onFollowUp(Boolean(on))}
          />
          Recordarme hacer seguimiento el {shortDay(reminderDay)} si no {plural ? 'han' : 'ha'} respondido
        </label>
      )}
      {quote.sentVia === 'whatsapp' && (
        <p className='w-[32.5rem] text-center font-code t-small text-smoke'>
          Adjunta el PDF en el chat de WhatsApp: está abierto en Finder.
        </p>
      )}
      {error && <p className='t-caption text-coral'>{error}</p>}
      <div className='flex items-center gap-2.5'>
        <Button color='primary' variant='text' size='small' onClick={onReveal}>
          <LuFolder /> Abrir la carpeta
        </Button>
        <Button color='primary' variant='outlined' size='small' onClick={onView}>
          Ver el presupuesto
        </Button>
        <Button color='accent' variant='solid' size='small' onClick={onBack}>
          Volver a presupuestos
        </Button>
      </div>
    </main>
  );
};
