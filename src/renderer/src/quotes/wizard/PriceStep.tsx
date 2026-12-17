import { InputNumber, Slider, Switch } from 'polpo/components';
import { type CSSProperties } from 'react';

import { VAT_RATE, formatMoney, formatShare, quoteTotals } from '../../../../shared/quote-math';
import {
  CONTINGENCY_MAX,
  DEPOSIT_OPTIONS,
  MARGIN_MAX,
  ROUNDING_OPTIONS,
  VALIDITY_OPTIONS,
  type Quote,
  type QuotePricing,
} from '../../../../shared/quotes';
import { Chip, InfoRow, InfoSection } from '../parts';

import { BigFigure, SettingRow } from './parts';

const roundingText = (step: number) => (step ? `A ${formatMoney(step).slice(2)}` : 'No');

/** For whom the price is: "la pareja" when the client is two or more people. */
export const priceFor = (quote: Pick<Quote, 'client'>) =>
  quote.client.people.filter(person => person.firstName.trim()).length > 1 ? 'la pareja' : 'el cliente';

/** Imprevistos and Margen: a slider, its value in a small box and what it adds up to. */
const PercentControl = ({
  name,
  value,
  max,
  amount,
  onChange,
}: {
  name: string;
  value: number;
  max: number;
  amount: number;
  onChange: (value: number) => void;
}) => {
  const clamp = (next: number) => Math.min(Math.max(Math.round(next) || 0, 0), max);
  // The gold part of the track ends under the knob's center (14 px knob).
  const fill = `calc(7px + ${value / max} * (100% - 14px))`;

  return (
    <>
      <div className='price-slider min-w-0 flex-1' style={{ '--fill': fill } as CSSProperties}>
        <Slider
          name={`${name}-slider`}
          onlySlider
          min={0}
          max={max}
          step={1}
          value={value}
          setValue={next => onChange(clamp(next))}
        />
      </div>
      <div className='price-box w-16 shrink-0'>
        <InputNumber
          name={`${name}-value`}
          value={value}
          setValue={next => onChange(clamp(next))}
          format={next => `${next} %`}
        />
      </div>
      <span className='w-[5.25rem] shrink-0 text-right font-code t-small text-ash'>{formatMoney(amount)}</span>
    </>
  );
};

type Props = { quote: Quote; onChange: (pricing: QuotePricing) => void };

/** Figma 06 · Nuevo presupuesto — 4 Precio: what turns the costs into the price for the client. */
export const PriceStep = ({ quote, onChange }: Props) => {
  const { pricing } = quote;
  const totals = quoteTotals(quote.groups, pricing);
  const set = (patch: Partial<QuotePricing>) => onChange({ ...pricing, ...patch });

  return (
    <div className='flex flex-col'>
      <SettingRow label='Imprevistos' hint='Colchón para lo que no se ve venir.'>
        <PercentControl
          name='contingency'
          value={pricing.contingencyPct}
          max={CONTINGENCY_MAX}
          amount={totals.contingency}
          onChange={contingencyPct => set({ contingencyPct })}
        />
      </SettingRow>
      <SettingRow label='Margen' hint='Sobre el costo total.'>
        <PercentControl
          name='margin'
          value={pricing.marginPct}
          max={MARGIN_MAX}
          amount={totals.margin}
          onChange={marginPct => set({ marginPct })}
        />
      </SettingRow>
      <SettingRow label='Redondear el precio' hint='Hacia arriba, a un número limpio.'>
        {ROUNDING_OPTIONS.map(step => (
          <Chip key={step} active={pricing.roundingStep === step} onClick={() => set({ roundingStep: step })}>
            {roundingText(step)}
          </Chip>
        ))}
      </SettingRow>
      <SettingRow label='Descuento' hint='Opcional. Se muestra en el PDF.'>
        <div className='price-box w-35 shrink-0'>
          <InputNumber
            name='discount'
            value={pricing.discount}
            setValue={discount => set({ discount: Math.max(0, Math.round(discount) || 0) })}
            format={formatMoney}
            decimalSeparator=','
          />
        </div>
      </SettingRow>
      <SettingRow label={`Cobrar IVA (${VAT_RATE} %)`} hint='Solo si facturas con IVA.'>
        <Switch
          name='vat'
          aria-label='Cobrar IVA'
          color='accent'
          size='small'
          value={pricing.vat}
          setValue={vat => set({ vat: Boolean(vat) })}
        />
        <span className='t-caption text-ash'>
          {pricing.vat ? `Se suma ${formatMoney(totals.vat)} al precio` : 'No incluido'}
        </span>
      </SettingRow>
      <SettingRow label='Anticipo para reservar' hint='El saldo se cobra una semana antes.'>
        {DEPOSIT_OPTIONS.map(pct => (
          <Chip key={pct} active={pricing.depositPct === pct} onClick={() => set({ depositPct: pct })}>
            {pct} %
          </Chip>
        ))}
      </SettingRow>
      <SettingRow label='Validez' hint='Luego se marca como vencido.'>
        {VALIDITY_OPTIONS.map(days => (
          <Chip key={days} active={pricing.validityDays === days} onClick={() => set({ validityDays: days })}>
            {days} días
          </Chip>
        ))}
      </SettingRow>
    </div>
  );
};

/** Step 4's inspector: the calculation, the price for the client, the payments and what Lina keeps. */
export const PriceInspector = ({ quote }: { quote: Quote }) => {
  const { pricing } = quote;
  const totals = quoteTotals(quote.groups, pricing);

  return (
    <>
      <InfoSection label='Cálculo'>
        <InfoRow label='Costo directo' value={formatMoney(totals.directCost)} strong bright />
        <InfoRow label={`Imprevistos · ${pricing.contingencyPct} %`} value={formatMoney(totals.contingency)} />
        <InfoRow label='Costo total' value={formatMoney(totals.totalCost)} strong bright />
        <InfoRow label={`Margen · ${pricing.marginPct} %`} value={formatMoney(totals.margin)} />
        {totals.discount > 0 && <InfoRow label='Descuento' value={`− ${formatMoney(totals.discount)}`} />}
        <InfoRow label='Redondeo' value={formatMoney(totals.rounding)} />
      </InfoSection>
      <BigFigure label={`Precio para ${priceFor(quote)}`} value={formatMoney(totals.price)} />
      {pricing.vat && (
        <InfoSection label={`Con IVA (${VAT_RATE} %)`}>
          <InfoRow label='IVA' value={formatMoney(totals.vat)} />
          <InfoRow label='Total con IVA' value={formatMoney(totals.priceWithVat)} strong bright />
        </InfoSection>
      )}
      <InfoSection label='Pagos'>
        <InfoRow label={`Anticipo · ${pricing.depositPct} %`} value={formatMoney(totals.deposit)} strong bright />
        <InfoRow label='Saldo' value={formatMoney(totals.balance)} />
      </InfoSection>
      <div className='flex flex-col gap-1 rounded-lg border border-border bg-raised px-3 py-2.5'>
        <span className='t-label font-semibold text-gold'>Te quedan {formatMoney(totals.keep)}</span>
        <span className='font-code t-small text-smoke'>
          {formatShare(totals.keepShare)} del precio después de costos. Solo lo ves tú.
        </span>
      </div>
    </>
  );
};
