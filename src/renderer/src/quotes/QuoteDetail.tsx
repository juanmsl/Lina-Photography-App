import { Button, DatePicker, Input, InputNumber } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useState, type ReactNode } from 'react';
import { LuCheck, LuDownload, LuFolder, LuPlus } from 'react-icons/lu';

import { formatMoney, quoteTotals } from '../../../shared/quote-math';
import { STATUS_LABEL, clientShortName, type QuotePayment, type QuoteView } from '../../../shared/quotes';
import { Dialog } from '../components/Dialog';

import { StatusPill } from './StatusPill';
import { RowMenu } from './costs/CostGroupsEditor';
import { formatEventDate, formatMoment } from './format';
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
  /** Deletes a payment registered by mistake (after its confirmation). */
  onDeletePayment: (payment: QuotePayment) => Promise<void>;
  /** "Reenviar": 08 again. */
  onResend: () => void;
  onWhatsApp: () => void;
  onFollowUp: (on: boolean) => void;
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
  onDeletePayment,
  onResend,
  onWhatsApp,
  onFollowUp,
}: Props) => {
  const [paying, setPaying] = useState(false);
  const [removing, setRemoving] = useState<QuotePayment | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const { totals, paid, depositPaid, balance } = paymentState(quote);
  const upcoming = quote.status === 'sent' && quote.expiresAt ? quote.expiresAt : null;
  const followUp = quote.status === 'sent' && quote.followUp && !quote.followUpDone ? quote.followUp : null;

  const removePayment = async () => {
    if (!removing) return;

    setRemoveError(null);

    try {
      await onDeletePayment(removing);
      setRemoving(null);
    } catch (failure) {
      setRemoveError((failure as Error).message);
    }
  };

  return (
    <>
      <main className='flex min-w-0 flex-1 flex-col gap-[1.125rem] px-8 pt-[1.625rem] pb-5'>
        <Breadcrumb items={['Presupuestos', `${STATUS_LABEL[quote.status]}s`, quote.number]} />
        <div className='flex items-center gap-4'>
          <h1 className='flex min-w-0 flex-1 items-center gap-3 overflow-hidden whitespace-nowrap'>
            <span className='min-w-0 truncate font-title text-[2.25rem] leading-none font-extrabold tracking-[-0.02em]'>
              {clientShortName(quote.client)}
            </span>
            <span className='min-w-0 shrink-[8] truncate font-serif text-[2rem] leading-none text-gold italic'>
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
            <Button color='primary' variant='text' size='small' onClick={onResend}>
              Reenviar
            </Button>
            <Button color='primary' variant='text' size='small' onClick={onWhatsApp}>
              WhatsApp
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
        {quote.payments.length > 0 && (
          <InfoSection label='Pagos'>
            {quote.payments.map(payment => (
              <div key={payment.id} className='flex items-center gap-2 border-b border-border py-1.5 last:border-b-0'>
                <span className='flex min-w-0 flex-1 flex-col'>
                  <span className='truncate t-caption text-foreground'>{payment.note || 'Pago'}</span>
                  <span className='font-code t-small text-smoke'>{formatEventDate(payment.date)}</span>
                </span>
                <span className='font-code t-small text-ash'>{formatMoney(payment.amount)}</span>
                <RowMenu
                  id={`payment-${payment.id}`}
                  label={`Más acciones del pago de ${formatMoney(payment.amount)}`}
                  items={[
                    {
                      label: 'Borrar pago…',
                      danger: true,
                      onClick: () => {
                        setRemoveError(null);
                        setRemoving(payment);
                      },
                    },
                  ]}
                />
              </div>
            ))}
          </InfoSection>
        )}
        <Button color='primary' variant='outlined' size='small' fullWidth onClick={() => setPaying(true)}>
          <LuPlus /> Registrar un pago
        </Button>
        <section className='flex flex-col gap-3.5'>
          <div className='flex items-center justify-between gap-2'>
            <span className='eyebrow'>Actividad</span>
            {quote.status === 'sent' && !quote.followUp && (
              <button
                type='button'
                onClick={() => onFollowUp(true)}
                className='t-caption text-ash transition-colors hover:text-foreground'
              >
                Recordarme hacer seguimiento
              </button>
            )}
          </div>
          <ol className='flex flex-col gap-3.5'>
            {followUp && (
              <TimelineItem
                text='Hacer seguimiento'
                when={formatEventDate(followUp).replace(/ \d{4}$/, '')}
                future
                menu={
                  <RowMenu
                    id='follow-up-menu'
                    label='Más acciones del recordatorio'
                    items={[{ label: 'Quitar el recordatorio', onClick: () => onFollowUp(false) }]}
                  />
                }
              />
            )}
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
      <Dialog
        id='quote-delete-payment'
        title='¿Borrar el pago?'
        voice={removing ? `de ${formatMoney(removing.amount)}` : undefined}
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        error={removeError}
        actions={
          <>
            <Button color='primary' variant='text' size='small' onClick={() => setRemoving(null)}>
              Cancelar
            </Button>
            <Button color='alert' variant='solid' size='small' onClick={() => void removePayment()}>
              Borrar pago
            </Button>
          </>
        }
      >
        <p className='t-body text-ash'>
          {removing?.note ? `${removing.note} · ` : ''}
          {removing ? formatEventDate(removing.date) : ''}. Sale de los pagos de este presupuesto y queda anotado en la
          actividad. No se puede deshacer: si fue un error, vuelve a registrarlo.
        </p>
      </Dialog>
    </>
  );
};

/** One line of the activity: a gold dot for what happened, a hollow one for what is coming. */
const TimelineItem = ({
  text,
  when,
  future = false,
  menu,
}: {
  text: string;
  when: string;
  future?: boolean;
  /** Its ··· menu (the follow-up reminder). */
  menu?: ReactNode;
}) => (
  <li className='flex gap-3'>
    <span className={cn('mt-[0.3125rem] size-2 shrink-0 rounded-full', future ? 'border border-smoke' : 'bg-gold')} />
    <span className='flex min-w-0 flex-col gap-0.5'>
      <span className={cn('t-label', future ? 'text-ash' : 'text-foreground')}>{text}</span>
      <span className='font-code t-small text-smoke'>{when}</span>
    </span>
    {menu && <span className='ml-auto'>{menu}</span>}
  </li>
);
