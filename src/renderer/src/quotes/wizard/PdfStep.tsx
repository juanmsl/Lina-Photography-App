import { Input, Switch } from 'polpo/components';
import { LuLock } from 'react-icons/lu';

import { defaultFileName } from '../../../../shared/proposal';
import { Chip } from '../parts';
import { ProposalPreview } from '../proposal/ProposalPreview';

import type { PdfOptions, Quote } from '../../../../shared/quotes';

/** Step 5 · PDF (Figma 07): the proposal as the client will get it. */
export const PdfStep = ({ quote }: { quote: Quote }) => (
  <div className='flex h-full min-h-[30rem] flex-col rounded-[0.625rem] border border-border bg-background-paper p-6'>
    <ProposalPreview quote={quote} caption />
  </div>
);

export const ToggleRow = ({
  name,
  label,
  hint,
  value,
  onChange,
}: {
  name: string;
  label: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) => (
  <div className='flex items-center gap-3 border-b border-border py-3'>
    <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
      <span className='t-label font-medium text-foreground'>{label}</span>
      <span className='font-code t-small text-smoke'>{hint}</span>
    </div>
    <Switch
      name={name}
      aria-label={label}
      color='accent'
      size='small'
      value={value}
      setValue={next => onChange(Boolean(next))}
    />
  </div>
);

/** Step 5's inspector: "Opciones del PDF" (Figma 07). Saved with the quote. */
export const PdfInspector = ({ quote, onChange }: { quote: Quote; onChange: (pdf: PdfOptions) => void }) => {
  const { pdf } = quote;
  const set = (patch: Partial<PdfOptions>) => onChange({ ...pdf, ...patch });
  const couple = quote.client.people.filter(person => person.firstName.trim()).length > 1;

  return (
    <>
      <span className='eyebrow'>Opciones del PDF</span>
      <div className='flex flex-col gap-2.5 border-b border-border pb-3'>
        <span className='t-label font-medium text-foreground'>Tema</span>
        <div className='flex gap-1.5'>
          <Chip active={pdf.theme === 'light'} onClick={() => set({ theme: 'light' })}>
            Cuarto claro
          </Chip>
          <Chip active={pdf.theme === 'dark'} onClick={() => set({ theme: 'dark' })}>
            Cuarto oscuro
          </Chip>
        </div>
      </div>
      <div className='-mt-4 flex flex-col'>
        <ToggleRow
          name='pdf-item-prices'
          label='Precio por concepto'
          hint='Muestra el valor de cada ítem.'
          value={pdf.itemPrices}
          onChange={itemPrices => set({ itemPrices })}
        />
        <ToggleRow
          name='pdf-conditions'
          label='Condiciones'
          hint='Pago, horas extra y entrega.'
          value={pdf.conditions}
          onChange={conditions => set({ conditions })}
        />
        <ToggleRow
          name='pdf-signature'
          label='Espacio para firmar'
          hint={couple ? 'Para que la pareja acepte.' : 'Para que el cliente acepte.'}
          value={pdf.signature}
          onChange={signature => set({ signature })}
        />
      </div>
      <Input
        name='pdf-file-name'
        label='Nombre del archivo'
        value={pdf.fileName}
        placeholder={defaultFileName(quote)}
        setValue={fileName => set({ fileName })}
      />
      <p className='flex gap-2.5 rounded-lg border border-border bg-raised px-3 py-2.5 font-code t-small text-ash'>
        <LuLock className='mt-0.5 size-3.5 shrink-0 text-gold' />
        El PDF nunca muestra tus costos, los imprevistos ni el margen.{' '}
        {couple ? 'La pareja solo ve' : 'El cliente solo ve'} qué incluye y el precio.
      </p>
    </>
  );
};
