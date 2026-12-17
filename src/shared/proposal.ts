/**
 * What the client's PDF says (Figma "PDF · Propuesta para la pareja"), worked out from a quote. Pure, so the window
 * (preview and print), the main process (file name) and `node --test` share it. The PDF never shows costs,
 * contingency or margin: only what is included, the price, the payments and the conditions.
 */
import { formatMoney, quoteTotals, subtotal } from './quote-math.ts';
import { BLANK_SERVICE, clientName, clientShortName, isWedding, type Quote, type StudioSettings } from './quotes.ts';

/** What every PDF says about the studio and never changes; the rest is 12 · Datos del PDF (`StudioSettings`). */
export const STUDIO = {
  brand: 'Lina Nieto',
  tagline: 'Fotografía',
  role: 'Fotógrafa',
  web: 'linanieto.com',
  place: 'Bogotá, Colombia · 4°36′N 74°04′O',
  /** The address the proposals are emailed from (verified in Resend, like the site's quote form). */
  from: 'Lina Nieto <contacto@linanieto.com>',
  fromAddress: 'contacto@linanieto.com',
};

/** The PDF's footer: web · email · WhatsApp · Instagram, leaving out what is empty. */
export const studioFooter = (studio: Pick<StudioSettings, 'email' | 'whatsapp' | 'instagram'>) =>
  [STUDIO.web, studio.email, studio.whatsapp, studio.instagram].filter(Boolean).join(' · ');

const LONG_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const namedPeople = (quote: Pick<Quote, 'client'>) =>
  quote.client.people.map(person => person.firstName.trim()).filter(Boolean);

/** "su boda", "su sesión de moda", "tu sesión de retrato", "su sesión" (blank service). */
const occasion = (quote: Pick<Quote, 'serviceId' | 'serviceName' | 'client'>, plural: boolean) => {
  const own = plural ? 'su' : 'tu';

  if (isWedding(quote)) return `${own} boda`;

  if (quote.serviceId === BLANK_SERVICE.id) return `${own} sesión`;

  return `${own} sesión de ${quote.serviceName.toLocaleLowerCase('es')}`;
};

/** The email's subject (08): "Propuesta para su boda · Lina Nieto". */
export const proposalSubject = (quote: Pick<Quote, 'serviceId' | 'serviceName' | 'client'>) =>
  `Propuesta para ${occasion(quote, namedPeople(quote).length > 1)} · ${STUDIO.brand}`;

/**
 * The message of the email and of WhatsApp (Figma 08): "Hola, Ana y Luis: les comparto la propuesta para su boda
 * del 18 de abril. Si quieren ajustar algo, me cuentan y lo revisamos. Un abrazo, Lina."
 */
export const proposalMessage = (
  quote: Pick<Quote, 'serviceId' | 'serviceName' | 'client' | 'event'>,
  studio: Pick<StudioSettings, 'name'>,
) => {
  const names = namedPeople(quote);
  const plural = names.length > 1;
  const greeting = names.length
    ? `Hola, ${names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0]}:`
    : 'Hola:';
  const match = quote.event.date?.match(/^\d{4}-(\d{2})-(\d{2})$/);
  const day = match ? ` del ${Number(match[2])} de ${LONG_MONTHS[Number(match[1]) - 1]}` : '';
  const signer = studio.name.trim().split(/\s+/)[0] || STUDIO.brand;

  return plural
    ? `${greeting} les comparto la propuesta para ${occasion(quote, true)}${day}. Si quieren ajustar algo, me cuentan y lo revisamos. Un abrazo, ${signer}.`
    : `${greeting} te comparto la propuesta para ${occasion(quote, false)}${day}. Si quieres ajustar algo, me cuentas y lo revisamos. Un abrazo, ${signer}.`;
};

/** A WhatsApp number for wa.me: digits only, and Colombia's 57 before a 10-digit mobile number. */
export const whatsappNumber = (value: string) => {
  const digits = value.replace(/\D/g, '');

  return digits.length === 10 && digits.startsWith('3') ? `57${digits}` : digits;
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
