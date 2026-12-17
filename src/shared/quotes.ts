/**
 * The Cotizador's data (docs/cotizador.md): service rates (Tarifas) and quotes. Both live on this computer only,
 * in rates.json and quotes.json in the app data folder (src/main/quotes.ts), never in Sanity.
 *
 * Only types and pure helpers here, so the window, the main process and `node --test` can all use them.
 */
import type { PriceSettings } from './quote-math';

/** A row of costs (Figma "Fila de costo"). */
export type CostConcept = {
  id: string;
  name: string;
  /** Second line: what it covers ("Por hora de cobertura"). */
  detail: string;
  quantity: number;
  /** "horas", "fotos"… */
  unit: string;
  unitValue: number;
};

/** A rubro: "Equipo humano", "Postproducción"… */
export type CostGroup = { id: string; name: string; concepts: Array<CostConcept> };

/** What a new quote of a service starts with (Tarifas → "Valores por defecto"). */
export type ServiceDefaults = {
  contingencyPct: number;
  marginPct: number;
  depositPct: number;
  /** 0: no rounding. */
  roundingStep: number;
  validityDays: number;
};

/** A service and its template (Tarifas). */
export type ServiceRates = {
  id: string;
  name: string;
  /** Top and bottom colours of its card (Figma "Tarjeta de servicio"). */
  gradient: [string, string];
  groups: Array<CostGroup>;
  defaults: ServiceDefaults;
};

export type Rates = { services: Array<ServiceRates> };

/** Vencido is never stored: it is an Enviado whose validity has passed (see `quoteStatus`). */
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'expired';
export type StoredStatus = Exclude<QuoteStatus, 'expired'>;

/** One person of the client. A company is one person with no last name ("Café Altura"). */
export type Person = { firstName: string; lastName: string };

export type QuoteClient = {
  people: Array<Person>;
  email: string;
  whatsapp: string;
  /** "Cómo llegaron". */
  source: string;
};

export type QuoteEvent = {
  /** Day of the event, `YYYY-MM-DD`. */
  date: string | null;
  place: string;
  coverageHours: number | null;
  guests: number | null;
  deliveryWeeks: number | null;
  moments: Array<string>;
};

export type QuotePricing = PriceSettings & { validityDays: number };

export type QuoteActivity = { at: string; text: string };

export type Quote = {
  id: string;
  /** `2026-014`. */
  number: string;
  serviceId: string;
  /** The service's name when the quote was made (a service can be renamed or deleted later). */
  serviceName: string;
  client: QuoteClient;
  event: QuoteEvent;
  /** A copy of the template: later changes to Tarifas never touch it. */
  groups: Array<CostGroup>;
  pricing: QuotePricing;
  status: StoredStatus;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
  acceptedAt: string | null;
  activity: Array<QuoteActivity>;
  /** The wizard step a draft was left on (1 Servicio … 4 Precio), to open it there again. */
  step?: number;
  /** The furthest step reached: steps before it show as done in the wizard's sidebar. */
  reached?: number;
};

/** A quote as the window gets it: its status with Vencido worked out. */
export type QuoteView = Omit<Quote, 'status'> & { status: QuoteStatus; expiresAt: string | null };

export const STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: 'Borrador',
  sent: 'Enviado',
  accepted: 'Aceptado',
  expired: 'Vencido',
};

/** Options of Tarifas' "Valores por defecto" and of step 4 · Precio. */
export const CONTINGENCY_OPTIONS = [0, 3, 5, 8, 10, 15];
export const MARGIN_OPTIONS = [10, 15, 20, 25, 30, 35, 40, 50];
export const DEPOSIT_OPTIONS = [30, 50, 100];
export const ROUNDING_OPTIONS = [0, 50_000, 100_000, 500_000];
export const VALIDITY_OPTIONS = [15, 30, 60];

/** Step 4 · Precio's sliders: any whole percentage in these ranges (Tarifas only offers the options above). */
export const CONTINGENCY_MAX = 30;
export const MARGIN_MAX = 100;

/** Step 2 · Cliente y evento. */
export const SOURCE_OPTIONS = ['Instagram', 'Recomendación', 'linanieto.com', 'WhatsApp', 'Otro'];
export const DELIVERY_OPTIONS = [2, 4, 6, 8, 12];
/** "Momentos que se cubren" (only for weddings). */
export const WEDDING_MOMENTS = [
  'Preparativos',
  'Ceremonia',
  'Retratos de pareja',
  'Recepción',
  'Fiesta',
  'Día después',
];

/** A quote made from "En blanco": no service template. */
export const BLANK_SERVICE = { id: 'blank', name: 'Sin plantilla' };

/** The wizard steps that exist so far (5 · PDF arrives in stage 4). */
export const LAST_STEP = 4;

/** Weddings speak of "la pareja" and "la boda", and have guests and moments. */
export const isWedding = (quote: Pick<Quote, 'serviceId' | 'serviceName'>) =>
  quote.serviceId === 'boda' || /\bboda\b/i.test(quote.serviceName);

/** What a quote takes from its service (or from none, "En blanco"): a copy of the concepts and the defaults. */
export const fromTemplate = (service: ServiceRates | null, defaults: ServiceDefaults) => ({
  serviceId: service?.id ?? BLANK_SERVICE.id,
  serviceName: service?.name ?? BLANK_SERVICE.name,
  groups: (service?.groups ?? []).map(group => ({
    ...group,
    id: crypto.randomUUID(),
    concepts: group.concepts.map(concept => ({ ...concept, id: crypto.randomUUID() })),
  })),
  pricing: pricingFromDefaults(service?.defaults ?? defaults),
});

export const emptyClient = (): QuoteClient => ({
  people: [{ firstName: '', lastName: '' }],
  email: '',
  whatsapp: '',
  source: '',
});

export const emptyEvent = (): QuoteEvent => ({
  date: null,
  place: '',
  coverageHours: null,
  guests: null,
  deliveryWeeks: null,
  moments: [],
});

/** Whether step 2 can be left: the client needs at least one name. */
export const hasClientName = (client: QuoteClient) => client.people.some(person => person.firstName.trim());

const DAY = 24 * 60 * 60 * 1000;

/** When an Enviado stops being valid: its validity counts from the day it was sent. */
export const quoteExpiresAt = (quote: Pick<Quote, 'status' | 'sentAt' | 'pricing'>) =>
  quote.status === 'sent' && quote.sentAt
    ? new Date(new Date(quote.sentAt).getTime() + quote.pricing.validityDays * DAY).toISOString()
    : null;

/** Borrador and Aceptado as stored; an Enviado past its validity is Vencido. A draft never expires. */
export const quoteStatus = (quote: Pick<Quote, 'status' | 'sentAt' | 'pricing'>, now = new Date()): QuoteStatus => {
  const expiresAt = quoteExpiresAt(quote);

  return expiresAt && new Date(expiresAt).getTime() < now.getTime() ? 'expired' : quote.status;
};

export const quoteView = (quote: Quote, now = new Date()): QuoteView => ({
  ...quote,
  status: quoteStatus(quote, now),
  expiresAt: quoteExpiresAt(quote),
});

/** `2026-014`: the year and the number of the quote in that year. */
export const formatQuoteNumber = (year: number, count: number) => `${year}-${String(count).padStart(3, '0')}`;

/** Last number given out each year (`{ "2026": 14 }`), kept in quotes.json so a number is never given twice. */
export type QuoteCounters = Record<string, number>;

/** The number for a quote made in `year`, and the counters after giving it out. */
export const nextQuoteNumber = (counters: QuoteCounters, year: number) => {
  const count = (counters[String(year)] ?? 0) + 1;

  return { number: formatQuoteNumber(year, count), counters: { ...counters, [String(year)]: count } };
};

const fullName = ({ firstName, lastName }: Person) => [firstName, lastName].filter(Boolean).join(' ');

/** "Ana Gómez & Luis Pardo" (the list). */
export const clientName = ({ people }: Pick<QuoteClient, 'people'>) =>
  people.map(fullName).filter(Boolean).join(' & ') || 'Sin cliente';

/** "Ana & Luis" (the inspector); a company keeps its whole name. */
export const clientShortName = ({ people }: Pick<QuoteClient, 'people'>) =>
  (people.length > 1 ? people.map(p => p.firstName) : people.map(fullName)).filter(Boolean).join(' & ') ||
  'Sin cliente';

export const conceptCount = (groups: Array<CostGroup>) => groups.reduce((sum, group) => sum + group.concepts.length, 0);

export const pricingFromDefaults = (defaults: ServiceDefaults): QuotePricing => ({
  contingencyPct: defaults.contingencyPct,
  marginPct: defaults.marginPct,
  roundingStep: defaults.roundingStep,
  depositPct: defaults.depositPct,
  validityDays: defaults.validityDays,
  discount: 0,
  vat: false,
});
