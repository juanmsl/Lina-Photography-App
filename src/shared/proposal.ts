/**
 * What the client's PDF says (Figma "PDF · Propuesta para la pareja"), worked out from a quote. Pure, so the window
 * (preview and print), the main process (file name) and `node --test` share it. The PDF never shows costs,
 * contingency or margin: only what is included, the price, the payments and the conditions.
 */
import { formatMoney, quoteTotals, subtotal } from './quote-math.ts';
import { clientName, clientShortName, isWedding, type Quote } from './quotes.ts';

/**
 * Lina's details in the PDF. Fixed until 12 · Datos del PDF (stage 5) makes them editable.
 */
export const STUDIO = {
  brand: 'Lina Nieto',
  tagline: 'Fotografía',
  signer: 'Lina María Nieto Gómez',
  role: 'Fotógrafa',
  web: 'linanieto.com',
  email: 'contacto@linanieto.com',
  instagram: '@lix_marie',
  place: 'Bogotá, Colombia · 4°36′N 74°04′O',
};

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DAY = 24 * 60 * 60 * 1000;

/** `16 dic 2026`, in this computer's time zone. */
export const formatDay = (date: Date) => `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

/** `Sábado 18 abr 2027` from an event day (`2027-04-18`). */
export const formatLongDate = (date: string) => {
  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return date;

  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

  return `${WEEKDAYS[day.getDay()]} ${formatDay(day)}`;
};

/** `1.500`: a quantity inside a concept's text. */
const formatCount = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** A concept's line for the client, with `{n}` replaced by its quantity. */
export const fillText = (text: string, quantity: number) => text.replaceAll('{n}', formatCount(quantity)).trim();

/**
 * Splits `total` between items in proportion to `weights`, in whole thousands when `total` allows it, so the parts
 * always add up to exactly `total` (largest remainder). Equal parts when every weight is 0.
 */
export const shareOfPrice = (weights: Array<number>, total: number): Array<number> => {
  if (!weights.length) return [];

  const sum = weights.reduce((a, b) => a + b, 0);
  const parts = sum > 0 ? weights : weights.map(() => 1);
  const whole = sum > 0 ? sum : parts.length;
  const unit = total % 1000 === 0 ? 1000 : 1;
  const units = Math.round(total / unit);
  const exact = parts.map(weight => (weight * units) / whole);
  const shares = exact.map(Math.floor);
  const order = exact.map((value, index) => ({ index, rest: value - shares[index] })).sort((a, b) => b.rest - a.rest);

  for (let left = units - shares.reduce((a, b) => a + b, 0), i = 0; left > 0; left -= 1, i += 1) {
    shares[order[i % order.length].index] += 1;
  }

  return shares.map(share => share * unit);
};

export type ProposalItem = { text: string; price: number | null };
export type ProposalSection = { number: string; title: string; items: Array<ProposalItem> };

/**
 * "Qué incluye": each rubro under its name for the client, with the lines of its concepts that have a text and a
 * quantity. Rubros left with no line are skipped. With `itemPrices`, each line carries its share of the price
 * before the discount (split by cost), so the lines add up to the subtotal.
 */
export const proposalSections = (quote: Pick<Quote, 'groups' | 'pricing'>, itemPrices: boolean) => {
  const visible = quote.groups
    .map(group => ({
      title: group.clientName?.trim() || group.name,
      concepts: group.concepts.filter(concept => concept.quantity > 0 && concept.clientText?.trim()),
    }))
    .filter(group => group.concepts.length);
  const totals = quoteTotals(quote.groups, quote.pricing);
  const lines = visible.flatMap(group => group.concepts);
  const shares = itemPrices ? shareOfPrice(lines.map(subtotal), totals.price + totals.discount) : [];
  let at = 0;

  return visible.map((group, index): ProposalSection => ({
    number: String(index + 1).padStart(2, '0'),
    title: group.title,
    items: group.concepts.map(concept => ({
      text: fillText(concept.clientText ?? '', concept.quantity),
      price: itemPrices ? shares[at++] : null,
    })),
  }));
};

/** "para la boda de Ana & Luis" or "para Café Altura". */
export const proposalSubtitle = (quote: Pick<Quote, 'serviceId' | 'serviceName' | 'client'>) =>
  isWedding(quote) ? `para la boda de ${clientShortName(quote.client)}` : `para ${clientShortName(quote.client)}`;

/** The facts under the introduction: only the ones the quote has. */
export const proposalFacts = ({ event }: Pick<Quote, 'event'>) =>
  [
    { label: 'Fecha', value: event.date ? formatLongDate(event.date) : '' },
    { label: 'Lugar', value: event.place },
    { label: 'Cobertura', value: event.coverageHours ? `${event.coverageHours} horas` : '' },
    { label: 'Entrega', value: event.deliveryWeeks ? `${event.deliveryWeeks} semanas` : '' },
  ].filter(fact => fact.value);

/** "16 dic 2026 · válida hasta el 15 ene 2027": from the day it was sent, or today for a draft. */
export const proposalDates = (quote: Pick<Quote, 'sentAt' | 'pricing'>, now = new Date()) => {
  const issued = quote.sentAt ? new Date(quote.sentAt) : now;
  const until = new Date(issued.getTime() + quote.pricing.validityDays * DAY);

  return `${formatDay(issued)} · válida hasta el ${formatDay(until)}`;
};

/** The lines of "Inversión total": the breakdown (only with a discount or IVA) and the payments. */
export const proposalMoney = (quote: Pick<Quote, 'groups' | 'pricing'>) => {
  const totals = quoteTotals(quote.groups, quote.pricing);
  const breakdown = [
    totals.discount || totals.vat ? `Subtotal: ${formatMoney(totals.price + totals.discount)}` : '',
    totals.discount ? `Descuento: −${formatMoney(totals.discount)}` : '',
    totals.vat ? `IVA (19 %): ${formatMoney(totals.vat)}` : '',
  ].filter(Boolean);
  const vatNote = totals.vat ? ', más IVA' : '';
  const payments =
    quote.pricing.depositPct >= 100
      ? 'Se paga completo para reservar la fecha.'
      : `Anticipo para reservar la fecha: ${formatMoney(totals.deposit)} · Saldo una semana antes: ${formatMoney(totals.balance)}${vatNote}`;

  return { total: totals.priceWithVat, breakdown: breakdown.join(' · '), payments };
};

/** The conditions as the PDF lists them, ending with whether the values include IVA. */
export const proposalConditions = (quote: Pick<Quote, 'conditions' | 'pricing'>) => [
  ...quote.conditions.map(line => line.trim()).filter(Boolean),
  quote.pricing.vat ? 'Los valores incluyen el IVA del 19 %.' : 'Los valores no incluyen IVA.',
];

/** The client's signature line. */
export const proposalSigner = (quote: Pick<Quote, 'client'>) => ({
  name: clientName(quote.client),
  caption:
    quote.client.people.filter(person => person.firstName.trim()).length > 1
      ? 'Aceptamos la propuesta · fecha'
      : 'Acepto la propuesta · fecha',
});

const slug = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** `Propuesta-2026-014-Ana-y-Luis.pdf`. */
export const defaultFileName = (quote: Pick<Quote, 'number' | 'client'>) => {
  const people = quote.client.people.filter(person => person.firstName.trim());
  const names =
    people.length > 1
      ? people.map(person => slug(person.firstName)).join('-y-')
      : slug(people.map(person => `${person.firstName} ${person.lastName}`).join(''));

  return `Propuesta-${quote.number}${names ? `-${names}` : ''}.pdf`;
};

/** The name the PDF is saved with: the one Lina wrote (ending in .pdf, no folders) or the automatic one. */
export const pdfFileName = (quote: Pick<Quote, 'number' | 'client' | 'pdf'>) => {
  const custom = quote.pdf.fileName.replace(/[/\\:]/g, '-').trim();

  if (!custom) return defaultFileName(quote);

  return /\.pdf$/i.test(custom) ? custom : `${custom}.pdf`;
};
