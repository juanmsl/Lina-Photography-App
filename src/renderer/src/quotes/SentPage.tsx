import type { ReactNode } from 'react';

import { Button } from 'polpo/components';
import { LuCheck, LuFolder } from 'react-icons/lu';

import { clientShortName, type QuoteView } from '../../../shared/quotes';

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

type Props = {
  quote: QuoteView;
  path: string;
  size: number;
  onReveal: () => void;
  onView: () => void;
  onBack: () => void;
  error: string | null;
};

/**
 * Figma 09 · Propuesta enviada, as stage 4 has it: the PDF was saved (sending by email or WhatsApp comes in stage
 * 5), so it says where, and the quote is Enviado from now on.
 */
export const SentPage = ({ quote, path, size, onReveal, onView, onBack, error }: Props) => (
  <main className='flex min-w-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-8 pb-10'>
    <div className='flex size-14 items-center justify-center rounded-full bg-gold text-ink'>
      <LuCheck className='size-6' />
    </div>
    <div className='flex flex-col items-center'>
      <h1 className='font-title text-[2.25rem] leading-tight font-extrabold tracking-[-0.02em] text-foreground'>
        PDF listo
      </h1>
      <span className='font-serif text-[2rem] leading-tight text-gold italic'>
        para {clientShortName(quote.client)}
      </span>
    </div>
    <div className='w-[32.5rem] rounded-[0.625rem] border border-border bg-background-paper'>
      <Row label='Guardado en'>{shortPath(path)}</Row>
      <Row label='Tamaño'>{kilobytes(size)}</Row>
      <Row label='Cuándo'>{quote.sentAt ? formatMoment(quote.sentAt) : '—'}</Row>
      <div className='flex items-center justify-between gap-6 border-b border-border px-[1.125rem] py-2'>
        <span className='t-caption text-ash'>Estado</span>
        <StatusPill status={quote.status} />
      </div>
      <Row label='Vence'>{quote.expiresAt ? day(quote.expiresAt) : '—'}</Row>
    </div>
    <p className='w-[32.5rem] text-center font-code t-small text-smoke'>
      Envíalo por correo o WhatsApp adjuntando el archivo. Enviarlo desde aquí llega en la próxima versión.
    </p>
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
