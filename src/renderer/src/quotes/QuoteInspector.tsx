import { Button } from 'polpo/components';

import { formatMoney, quoteTotals } from '../../../shared/quote-math';
import { clientShortName, type QuoteView } from '../../../shared/quotes';

import { StatusPill } from './StatusPill';
import { formatEventDate, formatMoment, plural } from './format';
import { InfoRow, InfoSection } from './parts';

/**
 * The inspector of 01 · Presupuestos: the selected quote's event, price, activity and actions. A draft can be
 * edited or deleted; a quote that was sent opens in 10 and its PDF can be saved again.
 */
type Props = {
  quote: QuoteView | null;
  /** "Seguir editando": opens a draft in the wizard where it was left. */
  onEdit: (quote: QuoteView) => void;
  /** "Ver el presupuesto": 10 · detalle. */
  onView: (quote: QuoteView) => void;
  /** "Descargar PDF" of a quote that was sent. */
  onDownload: (quote: QuoteView) => void;
  /** "Eliminar borrador", after a confirmation. */
  onDelete: (quote: QuoteView) => void;
  /** What went wrong with the last action (saving the PDF). */
  error?: string | null;
};

export const QuoteInspector = ({ quote, onEdit, onView, onDownload, onDelete, error = null }: Props) => {
  if (!quote) {
    return (
      <aside className='flex w-85 shrink-0 items-center justify-center border-l border-border bg-background-paper px-5'>
        <span className='t-label text-smoke'>Elige un presupuesto para ver su resumen.</span>
      </aside>
    );
  }

  const totals = quoteTotals(quote.groups, quote.pricing);
  const { event } = quote;
  const couple = quote.client.people.length > 1;

  return (
    <aside
      aria-label={`Presupuesto ${quote.number}`}
      className='flex w-85 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-background-paper px-5 pt-4 pb-5'
    >
      <div className='flex items-center gap-2'>
        <span className='flex-1 font-code t-label font-medium text-foreground'>{quote.number}</span>
        <StatusPill status={quote.status} />
      </div>
      <div className='flex flex-col'>
        <span className='truncate font-title text-2xl font-extrabold tracking-[-0.01em] text-foreground'>
          {clientShortName(quote.client)}
        </span>
        <span className='truncate font-serif text-xl text-gold italic'>
          {quote.serviceName.toLocaleLowerCase('es')}
          {event.date ? ` · ${formatEventDate(event.date)}` : ''}
        </span>
      </div>
      {(event.place || event.coverageHours || event.deliveryWeeks) && (
        <InfoSection label='Evento'>
          {event.place && <InfoRow label='Lugar' value={event.place} />}
          {event.coverageHours ? (
            <InfoRow label='Cobertura' value={plural(event.coverageHours, 'hora', 'horas')} />
          ) : null}
          {event.deliveryWeeks ? (
            <InfoRow label='Entrega' value={plural(event.deliveryWeeks, 'semana', 'semanas')} />
          ) : null}
        </InfoSection>
      )}
      <InfoSection label='Precio'>
        <InfoRow
          label={couple ? 'Precio para la pareja' : 'Precio para el cliente'}
          value={formatMoney(totals.price)}
          strong
        />
        {quote.pricing.vat && <InfoRow label='Con IVA (19 %)' value={formatMoney(totals.priceWithVat)} />}
        <InfoRow label='Costo total' value={formatMoney(totals.totalCost)} />
        <InfoRow label='Te quedan' value={formatMoney(totals.keep)} />
        <InfoRow label={`Anticipo · ${quote.pricing.depositPct} %`} value={formatMoney(totals.deposit)} />
      </InfoSection>
      <InfoSection label='Actividad'>
        {quote.activity.map(item => (
          <InfoRow key={`${item.at}-${item.text}`} label={item.text} value={formatMoment(item.at)} />
        ))}
        {quote.status === 'expired' && quote.expiresAt && (
          <InfoRow label='Venció' value={formatMoment(quote.expiresAt)} />
        )}
        <InfoRow label='Último cambio' value={formatMoment(quote.updatedAt)} />
      </InfoSection>
      <div className='flex flex-col gap-4'>
        {error && <p className='t-caption text-coral'>{error}</p>}
        {quote.status === 'draft' ? (
          <>
            <Button color='accent' variant='solid' size='small' fullWidth onClick={() => onEdit(quote)}>
              Seguir editando
            </Button>
            <Button color='alert' variant='text' size='small' fullWidth onClick={() => onDelete(quote)}>
              Eliminar borrador
            </Button>
          </>
        ) : (
          <>
            <Button color='accent' variant='solid' size='small' fullWidth onClick={() => onView(quote)}>
              Ver el presupuesto
            </Button>
            <Button color='primary' variant='outlined' size='small' fullWidth onClick={() => onDownload(quote)}>
              Descargar PDF
            </Button>
          </>
        )}
      </div>
    </aside>
  );
};
