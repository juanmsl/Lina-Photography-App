import { Button, Input, Textarea } from 'polpo/components';
import { useEffect, useState } from 'react';

import { STUDIO, pdfFileName, proposalMessage, proposalSubject } from '../../../shared/proposal';
import { api } from '../api';
import { Dialog } from '../components/Dialog';

import { setStudio, useStudio } from './useStudio';

import type { SavedPdf } from '../../../shared/api';
import type { Quote, QuoteView } from '../../../shared/quotes';

type Props = {
  /** The quote to send; null keeps the dialog closed. */
  quote: Quote | QuoteView | null;
  onClose: () => void;
  /** Saves the wizard's pending changes before the PDF is printed. */
  beforeSend?: () => Promise<void>;
  onSent: (saved: SavedPdf) => void;
  /** "Ir a Datos del PDF" when the email is not connected yet. */
  onStudio: () => void;
};

/**
 * Figma 08 · Enviar por correo: Para, Asunto and Mensaje written from the quote (all editable) and the PDF attached.
 * It leaves from contacto@linanieto.com through Resend; without a key saved in 12 it points there instead.
 */
export const EmailDialog = ({ quote, onClose, beforeSend, onSent, onStudio }: Props) => {
  const studio = useStudio();
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openId = quote?.id ?? null;

  useEffect(() => {
    if (!quote) return;

    setTo(quote.client.email);
    setSubject(proposalSubject(quote));
    setMessage(proposalMessage(quote, studio ?? { name: '' }));
    setError(null);
    // Whether the email is connected may have changed since it was read.
    void api.getStudio().then(setStudio, () => undefined);
    // Written once each time it opens; later edits to the studio must not overwrite what Lina typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  const connected = studio?.emailConnected ?? false;

  const send = async () => {
    if (!quote) return;

    setSending(true);
    setError(null);

    try {
      await beforeSend?.();
      onSent(await api.emailQuote(quote.id, { to, subject, message }));
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      id='quote-email'
      title='Enviar por correo'
      note={`Sale desde ${STUDIO.fromAddress} con el PDF adjunto.`}
      isOpen={quote !== null}
      onClose={() => !sending && onClose()}
      error={error}
      actions={
        <>
          <Button color='primary' variant='text' size='small' disabled={sending} onClick={onClose}>
            Cancelar
          </Button>
          {connected ? (
            <Button
              color='accent'
              variant='solid'
              size='small'
              disabled={sending || !to.trim() || !subject.trim()}
              onClick={() => void send()}
            >
              {sending ? 'Enviando…' : 'Enviar propuesta'}
            </Button>
          ) : (
            <Button color='accent' variant='solid' size='small' onClick={onStudio}>
              Ir a Datos del PDF
            </Button>
          )}
        </>
      }
    >
      <div className='flex flex-col gap-3.5'>
        <Input name='email-to' label='Para' type='email' value={to} setValue={setTo} placeholder='cliente@correo.com' />
        <Input name='email-subject' label='Asunto' value={subject} setValue={setSubject} />
        <Textarea
          name='email-message'
          label='Mensaje'
          rows={3}
          resize='vertical'
          value={message}
          setValue={setMessage}
        />
        {quote && (
          <div className='flex items-center gap-2.5 rounded-md border border-border bg-background px-2.5 py-2'>
            <span className='rounded-[0.25rem] bg-gold px-1.5 py-0.5 font-code text-[0.625rem] font-medium text-ink'>
              PDF
            </span>
            <span className='min-w-0 flex-1 truncate font-code t-small text-foreground'>{pdfFileName(quote)}</span>
          </div>
        )}
        {!connected && (
          <p className='font-code t-small text-coral'>
            Para enviar desde la app, conecta tu cuenta de Resend en Datos del PDF.
          </p>
        )}
      </div>
    </Dialog>
  );
};
