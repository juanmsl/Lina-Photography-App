/**
 * The Cotizador's calculation (docs/cotizador.md → Calculation), shared by the window (live totals) and the main
 * process (the PDF, stage 4). Pure and without imports, so `node --test` can run it as it is.
 *
 * All money is in whole Colombian pesos. Percentages are whole numbers (5 means 5 %).
 */

/** A concept as the calculation sees it: quantity × unit value. */
export type CostLine = { quantity: number; unitValue: number };

/** A rubro: a named group of concepts. */
export type CostGroupLines = { concepts: Array<CostLine> };

export type PriceSettings = {
  /** Imprevistos, % of the direct cost. */
  contingencyPct: number;
  /** Margen, % of the total cost. */
  marginPct: number;
  /** Round the price up to a multiple of this (0: no rounding). */
  roundingStep: number;
  /** Descuento in pesos, taken off before rounding. */
  discount: number;
  /** Cobrar IVA: 19 % added on top of the price. */
  vat: boolean;
  /** Anticipo, % of the price. */
  depositPct: number;
};

export type QuoteTotals = {
  /** Subtotal of each rubro, in order. */
  groups: Array<number>;
  directCost: number;
  contingency: number;
  totalCost: number;
  margin: number;
  /** Total cost + margin − discount, before rounding. */
  unroundedPrice: number;
  /** What the client pays, before IVA. */
  price: number;
  rounding: number;
  discount: number;
  vat: number;
  /** Price + IVA. */
  priceWithVat: number;
  deposit: number;
  balance: number;
  /** "Te quedan": margin + rounding − discount. */
  keep: number;
  /** "Te quedan" as a share of the price (0–1). */
  keepShare: number;
};

export const VAT_RATE = 19;

const percentOf = (amount: number, pct: number) => Math.round((amount * pct) / 100);

const whole = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0);

export const subtotal = ({ quantity, unitValue }: CostLine) => whole(quantity) * whole(unitValue);

export const groupTotal = ({ concepts }: CostGroupLines) => concepts.reduce((sum, line) => sum + subtotal(line), 0);

/** Every amount of a quote from its rubros and its price settings. */
export const quoteTotals = (groups: Array<CostGroupLines>, settings: PriceSettings): QuoteTotals => {
  const groupTotals = groups.map(groupTotal);
  const directCost = groupTotals.reduce((sum, value) => sum + value, 0);
  const contingency = percentOf(directCost, settings.contingencyPct);
  const totalCost = directCost + contingency;
  const margin = percentOf(totalCost, settings.marginPct);
  const discount = whole(settings.discount);
  const unroundedPrice = Math.max(0, totalCost + margin - discount);
  const step = whole(settings.roundingStep);
  const price = step > 0 ? Math.ceil(unroundedPrice / step) * step : unroundedPrice;
  const rounding = price - unroundedPrice;
  const vat = settings.vat ? percentOf(price, VAT_RATE) : 0;
  const deposit = percentOf(price, settings.depositPct);
  const keep = margin + rounding - discount;

  return {
    groups: groupTotals,
    directCost,
    contingency,
    totalCost,
    margin,
    unroundedPrice,
    price,
    rounding,
    discount,
    vat,
    priceWithVat: price + vat,
    deposit,
    balance: price - deposit,
    keep,
    keepShare: price > 0 ? keep / price : 0,
  };
};

/** `$ 12.900.000`: pesos with dots between thousands, as in Figma. */
export const formatMoney = (amount: number) => {
  const sign = amount < 0 ? '−' : '';
  const digits = String(Math.abs(Math.round(amount))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return `${sign}$ ${digits}`;
};

/** `23 %` from a share (0.232 → 23 %). */
export const formatShare = (share: number) => `${Math.round(share * 100)} %`;
