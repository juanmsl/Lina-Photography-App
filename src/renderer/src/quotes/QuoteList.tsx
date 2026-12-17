import { Button, Menu } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useModal } from 'polpo/hooks';
import { LuChevronDown } from 'react-icons/lu';

import { formatMoney } from '../../../shared/quote-math';
import { clientName, type QuoteStatus, type QuoteView } from '../../../shared/quotes';

import { StatusPill } from './StatusPill';
import { formatEventDate, plural } from './format';
import { Breadcrumb, Chip, PageTitle } from './parts';

export type QuoteSort = 'recent' | 'event' | 'total';
export type StatusFilter = QuoteStatus | 'all';

const SORTS: Array<{ id: QuoteSort; label: string }> = [
  { id: 'recent', label: 'Más recientes' },
  { id: 'event', label: 'Fecha del evento' },
  { id: 'total', label: 'Mayor total' },
];

const CHIPS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'draft', label: 'Borradores' },
  { id: 'sent', label: 'Enviados' },
  { id: 'accepted', label: 'Aceptados' },
];

/** A quote of the list with its price worked out. */
export type QuoteRow = { quote: QuoteView; price: number };

type Props = {
  /** The quotes in scope (every one, or one service's), before the status filter and the search. */
  scope: Array<QuoteRow>;
  /** What the table shows: `scope` filtered, searched and sorted. */
  rows: Array<QuoteRow>;
  total: number;
  crumb: string;
  status: StatusFilter;
  setStatus: (status: StatusFilter) => void;
  sort: QuoteSort;
  setSort: (sort: QuoteSort) => void;
  search: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRates: () => void;
};

const count = (rows: Array<QuoteRow>, status: StatusFilter) =>
  status === 'all' ? rows.length : rows.filter(row => row.quote.status === status).length;

/** Figma 01 · Presupuestos: title, summary, filters, the order and the table (Figma "Fila de presupuesto"). */
export const QuoteList = ({
  scope,
  rows,
  total,
  crumb,
  status,
  setStatus,
  sort,
  setSort,
  search,
  selectedId,
  onSelect,
  onRates,
}: Props) => {
  const sortMenu = useModal<HTMLButtonElement>();
  const accepted = scope.filter(row => row.quote.status === 'accepted');

  return (
    <main className='flex min-w-0 flex-1 flex-col gap-[1.125rem] overflow-y-auto px-8 pt-[1.625rem] pb-5'>
      <Breadcrumb items={['Presupuestos', crumb]} />
      <PageTitle title='Presupuestos' voice={`${total} en total`}>
        <Button color='primary' variant='text' size='small' onClick={onRates}>
          Ver tarifas
        </Button>
      </PageTitle>
      <p className='flex flex-wrap gap-x-[1.125rem] font-code t-caption'>
        <span className='text-ash'>{plural(scope.length, 'presupuesto', 'presupuestos')}</span>
        <span className='text-prussian'>{plural(count(scope, 'sent'), 'enviado', 'enviados')}</span>
        <span className='text-gold'>
          {plural(accepted.length, 'aceptado', 'aceptados')} ·{' '}
          {formatMoney(accepted.reduce((sum, row) => sum + row.price, 0))}
        </span>
        <span className='text-smoke'>{plural(count(scope, 'draft'), 'borrador', 'borradores')}</span>
      </p>
      <div className='flex items-center gap-1.5'>
        {CHIPS.map(chip => (
          <Chip key={chip.id} active={status === chip.id} onClick={() => setStatus(chip.id)}>
            {chip.label} · {count(scope, chip.id)}
          </Chip>
        ))}
        {status === 'expired' && (
          <Chip active onClick={() => setStatus('expired')}>
            Vencidos · {count(scope, 'expired')}
          </Chip>
        )}
        <div className='flex-1' />
        <button
          ref={sortMenu.containerRef}
          type='button'
          onClick={sortMenu.openModal}
          aria-haspopup='menu'
          className='flex items-center gap-1.5 t-caption text-ash hover:text-foreground'
        >
          {SORTS.find(item => item.id === sort)?.label}
          <LuChevronDown className='size-[0.8125rem]' />
        </button>
        <Menu
          id='quote-sort'
          isOpen={sortMenu.isOpen}
          onClose={sortMenu.closeModal}
          containerRef={sortMenu.containerRef}
          position='bottom right'
          offset={6}
          className='quote-menu'
          backdrop='transparent'
        >
          {SORTS.map(item => (
            <Menu.Option
              key={item.id}
              label={item.label}
              selected={item.id === sort}
              onClick={() => {
                setSort(item.id);
                sortMenu.closeModal();
              }}
            />
          ))}
        </Menu>
      </div>
      <div role='table' aria-label='Presupuestos' className='flex flex-col gap-0.5'>
        <div role='row' className='quote-columns border-b border-border px-3 pb-2'>
          {['N.º', 'Cliente y servicio', 'Evento', 'Total', 'Estado'].map((label, index) => (
            <span
              key={label}
              role='columnheader'
              className={cn('eyebrow', index === 3 && 'text-right', index === 4 && 'pl-6')}
            >
              {label}
            </span>
          ))}
        </div>
        {rows.map(({ quote, price }) => {
          const selected = quote.id === selectedId;

          return (
            <button
              key={quote.id}
              type='button'
              role='row'
              aria-selected={selected}
              onClick={() => onSelect(quote.id)}
              className={cn(
                'quote-columns items-center rounded-lg border px-3 py-[0.6875rem] text-left transition-colors',
                selected ? 'border-gold bg-raised' : 'border-transparent hover:bg-raised/60',
              )}
            >
              <span className='font-code t-small text-smoke'>{quote.number}</span>
              <span className='flex min-w-0 flex-col gap-0.5 pr-3'>
                <span className='truncate t-label font-medium text-foreground'>{clientName(quote.client)}</span>
                <span className='truncate font-code t-small text-smoke'>{quote.serviceName}</span>
              </span>
              <span className='t-caption text-ash'>{formatEventDate(quote.event.date)}</span>
              <span className='text-right t-label font-medium text-foreground'>{formatMoney(price)}</span>
              <span className='pl-6'>
                <StatusPill status={quote.status} />
              </span>
            </button>
          );
        })}
        {rows.length === 0 && (
          <p className='px-3 py-10 text-center t-label text-smoke'>
            {search ? `Ningún presupuesto coincide con “${search}”.` : 'No hay presupuestos con este filtro.'}
          </p>
        )}
      </div>
    </main>
  );
};
