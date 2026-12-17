import { Button, DatePicker, Input, InputNumber } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useState } from 'react';
import { LuCheck, LuDownload, LuFolder, LuPlus } from 'react-icons/lu';

import { formatMoney, quoteTotals } from '../../../shared/quote-math';
import { STATUS_LABEL, clientShortName, type QuotePayment, type QuoteView } from '../../../shared/quotes';
import { Dialog } from '../components/Dialog';

import { StatusPill } from './StatusPill';
import { RowMenu } from './costs/CostGroupsEditor';
import { formatMoment } from './format';
import { Breadcrumb, InfoRow, InfoSection } from './parts';
import { ProposalPreview } from './proposal/ProposalPreview';

/** What has been paid and what is left (10's "Dinero"). Payments go to the deposit first. */
export const paymentState = (quote: QuoteView) => {
  const totals = quoteTotals(quote.groups, quote.pricing);
  const paid = quote.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const due = totals.priceWithVat;

  return {
    totals,
    paid,
    depositPaid: paid >= totals.deposit,
    balance: Math.max(0, due - Math.max(paid, totals.deposit)),
    left: Math.max(0, due - paid),
  };
};

const today = () => {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/** "Registrar un pago": how much, when and a note. */
const PaymentDialog = ({
  quote,
  isOpen,
  onClose,
  onSave,
}: {
  quote: QuoteView;
  isOpen: boolean;
  onClose: () => void;
  onSave: (payment: Omit<QuotePayment, 'id'>) => Promise<void>;
}) => {
  const { totals, depositPaid, left } = paymentState(quote);
  const suggested = depositPaid ? left : totals.deposit;
  const [amount, setAmount] = useState(suggested);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState(depositPaid ? 'Saldo' : 'Anticipo');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);

    try {
      await onSave({ amount, date, note });
      onClose();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      id='quote-payment'
      title='Registrar un pago'
      voice={`del ${quote.number}`}
      isOpen={isOpen}
      onClose={onClose}
      error={error}
      actions={
        <>
          <Button color='primary' variant='text' size='small' onClick={onClose}>
            Cancelar
          </Button>
          <Button
            color='accent'
            variant='solid'
            size='small'
            disabled={saving || amount <= 0}
            onClick={() => void save()}
          >
            Registrar pago
          </Button>
        </>
      }
    >
      <div className='grid grid-cols-2 gap-4'>
        <div className='price-box'>
          <InputNumber
            name='payment-amount'
            label='Valor'
            value={amount}
            setValue={value => setAmount(Math.max(0, Math.round(value)))}
            format={formatMoney}
            decimalSeparator=','
          />
        </div>
        <DatePicker name='payment-date' label='Fecha' value={date} setValue={value => setDate(value || today())} />
        <div className='col-span-2'>
          <Input name='payment-note' label='Nota' value={note} setValue={setNote} placeholder='Anticipo, saldo…' />
        </div>
      </div>
      <p className='font-code t-small text-smoke'>
        Quedan {formatMoney(left)} por pagar de {formatMoney(totals.priceWithVat)}.
      </p>
    </Dialog>
  );
};

type Props = {
  quote: QuoteView;
  error: string | null;
  onDuplicate: () => void;
  onEdit: () => void;
  onAccepted: (accepted: boolean) => void;
  onDownload: () => void;
  onReveal: () => void;
  onPayment: (payment: Omit<QuotePayment, 'id'>) => Promise<void>;
};

/**
 * Figma 10 · Presupuesto — detalle: a quote that was sent (or accepted, or expired), with its PDF as the client got
 * it, its money and its activity.
 */
export const QuoteDetail = ({
  quote,
  error,
  onDuplicate,
  onEdit,
  onAccepted,
  onDownload,
  onReveal,
  onPayment,
}: Props) => {
  const [paying, setPaying] = useState(false);
  const { totals, paid, depositPaid, balance } = paymentState(quote);
  const later = 'Llega en la próxima versión.';
  const upcoming = quote.status === 'sent' && quote.expiresAt ? quote.expiresAt : null;

  return (
    <>
      <main className='flex min-w-0 flex-1 flex-col gap-[1.125rem] px-8 pt-[1.625rem] pb-5'>
        <Breadcrumb items={['Presupuestos', `${STATUS_LABEL[quote.status]}s`, quote.number]} />
        <div className='flex items-center gap-4'>
          <h1 className='flex min-w-0 flex-1 items-center gap-3 whitespace-nowrap'>
            <span className='font-title text-[2.25rem] leading-none font-extrabold tracking-[-0.02em]'>
              {clientShortName(quote.client)}
            </span>
            <span className='truncate font-serif text-[2rem] leading-none text-gold italic'>
              {quote.serviceName.toLocaleLowerCase('es')}
            </span>
            <StatusPill status={quote.status} />
          </h1>
          <Button color='primary' variant='text' size='small' onClick={onDuplicate}>
            Duplicar
          </Button>
          <Button color='primary' variant='outlined' size='small' onClick={onEdit}>
            Editar
          </Button>
          {quote.status === 'accepted' ? (
            <RowMenu
              id='quote-detail-menu'
              label='Más acciones'
              items={[{ label: 'Volver a enviado', onClick: () => onAccepted(false) }]}
            />
          ) : (
            <Button color='accent' variant='solid' size='small' onClick={() => onAccepted(true)}>
              <LuCheck /> Marcar aceptado
            </Button>
          )}
        </div>
        {error && <p className='t-caption text-coral'>{error}</p>}
        <div className='flex min-h-0 flex-1 flex-col rounded-[0.625rem] border border-border bg-background-paper px-6 pt-5 pb-3'>
          <ProposalPreview quote={quote} />
          <div className='flex shrink-0 items-center justify-center gap-2 pt-3'>
            <Button color='primary' variant='text' size='small' onClick={onDownload}>
              <LuDownload /> Descargar de nuevo
            </Button>
            <Button color='primary' variant='text' size='small' disabled title={later} className='opacity-40'>
              Reenviar
            </Button>
            <Button color='primary' variant='text' size='small' disabled={!quote.pdfPath} onClick={onReveal}>
              <LuFolder /> Abrir la carpeta
            </Button>
          </div>
        </div>
      </main>
      <aside
        aria-label={`Presupuesto ${quote.number}`}
        className='flex w-85 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-background-paper px-5 pt-4 pb-5'
      >
        <InfoSection label='Dinero'>
          <InfoRow label='Precio' value={formatMoney(totals.priceWithVat)} strong />
          <InfoRow label={`Anticipo · ${depositPaid ? 'pagado' : 'pendiente'}`} value={formatMoney(totals.deposit)} />
          {paid > 0 && <InfoRow label='Pagado' value={formatMoney(paid)} />}
          <InfoRow label='Saldo' value={formatMoney(balance)} />
          <InfoRow label='Te quedan' value={formatMoney(totals.keep)} />
        </InfoSection>
        <Button color='primary' variant='outlined' size='small' fullWidth onClick={() => setPaying(true)}>
          <LuPlus /> Registrar un pago
        </Button>
        <section className='flex flex-col gap-3.5'>
          <span className='eyebrow'>Actividad</span>
          <ol className='flex flex-col gap-3.5'>
            {upcoming && (
              <TimelineItem text='Vence la propuesta' when={formatMoment(upcoming).replace(/, \d.*$/, '')} future />
            )}
            {quote.status === 'expired' && quote.expiresAt && (
              <TimelineItem text='Venció la propuesta' when={formatMoment(quote.expiresAt)} />
            )}
            {[...quote.activity].reverse().map(item => (
              <TimelineItem key={`${item.at}-${item.text}`} text={item.text} when={formatMoment(item.at)} />
            ))}
          </ol>
        </section>
      </aside>
      {paying && <PaymentDialog quote={quote} isOpen={paying} onClose={() => setPaying(false)} onSave={onPayment} />}
    </>
  );
};

/** One line of the activity: a gold dot for what happened, a hollow one for what is coming. */
const TimelineItem = ({ text, when, future = false }: { text: string; when: string; future?: boolean }) => (
  <li className='flex gap-3'>
    <span className={cn('mt-[0.3125rem] size-2 shrink-0 rounded-full', future ? 'border border-smoke' : 'bg-gold')} />
    <span className='flex min-w-0 flex-col gap-0.5'>
      <span className={cn('t-label', future ? 'text-ash' : 'text-foreground')}>{text}</span>
      <span className='font-code t-small text-smoke'>{when}</span>
    </span>
  </li>
);
