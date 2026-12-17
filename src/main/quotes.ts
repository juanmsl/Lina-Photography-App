import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { app } from 'electron';

import { DEFAULT_SERVICES } from '../shared/quote-templates';
import {
  CONTINGENCY_OPTIONS,
  DEPOSIT_OPTIONS,
  MARGIN_OPTIONS,
  ROUNDING_OPTIONS,
  VALIDITY_OPTIONS,
  quoteView,
  type CostGroup,
  type Quote,
  type QuoteCounters,
  type QuoteView,
  type Rates,
  type ServiceDefaults,
  type ServiceRates,
} from '../shared/quotes';

/**
 * The Cotizador's data, on this computer only (docs/cotizador.md → Storage), in the app data folder
 * (~/Library/Application Support/lina-revelado-app):
 *
 * - rates.json: the services and their templates (Tarifas), written from DEFAULT_SERVICES the first time.
 * - quotes.json: the quotes and the yearly counters of their numbers (`counters`), so a number is never given
 *   twice, even after a quote is deleted.
 *
 * Quotes are private business data: they never go to Sanity.
 */

type QuotesFile = { counters: QuoteCounters; quotes: Array<Quote> };

const dir = () => app.getPath('userData');
const ratesFile = () => join(dir(), 'rates.json');
const quotesFile = () => join(dir(), 'quotes.json');

const readJson = async <T>(file: string): Promise<T | null> => {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return null;
  }
};

/** Writes a whole file at once (a copy, then a rename), so a crash never leaves half a file. */
const writeJson = async (file: string, data: unknown) => {
  await mkdir(dir(), { recursive: true });
  await writeFile(`${file}.tmp`, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  await rename(`${file}.tmp`, file);
};

const text = (value: unknown, max = 200) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const amount = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), 1e12) : 0;

/** A known option, or the default when the value is not one of them. */
const option = (value: unknown, options: Array<number>, fallback: number) =>
  typeof value === 'number' && options.includes(value) ? value : fallback;

const cleanDefaults = (defaults: Partial<ServiceDefaults> | undefined): ServiceDefaults => ({
  contingencyPct: option(defaults?.contingencyPct, CONTINGENCY_OPTIONS, 5),
  marginPct: option(defaults?.marginPct, MARGIN_OPTIONS, 30),
  depositPct: option(defaults?.depositPct, DEPOSIT_OPTIONS, 50),
  roundingStep: option(defaults?.roundingStep, ROUNDING_OPTIONS, 100_000),
  validityDays: option(defaults?.validityDays, VALIDITY_OPTIONS, 30),
});

const cleanGroups = (groups: Array<CostGroup> | undefined): Array<CostGroup> =>
  (Array.isArray(groups) ? groups : []).map(group => ({
    id: text(group.id, 80) || crypto.randomUUID(),
    name: text(group.name) || 'Rubro',
    concepts: (Array.isArray(group.concepts) ? group.concepts : []).map(concept => ({
      id: text(concept.id, 80) || crypto.randomUUID(),
      name: text(concept.name) || 'Concepto',
      detail: text(concept.detail),
      quantity: amount(concept.quantity),
      unit: text(concept.unit, 40),
      unitValue: amount(concept.unitValue),
    })),
  }));

const HEX = /^#[0-9a-f]{6}$/i;

const cleanService = (service: ServiceRates): ServiceRates => ({
  id: text(service.id, 80),
  name: text(service.name, 60),
  gradient:
    Array.isArray(service.gradient) && service.gradient.every(color => HEX.test(String(color)))
      ? [service.gradient[0], service.gradient[1]]
      : ['#9e9e99', '#333336'],
  groups: cleanGroups(service.groups),
  defaults: cleanDefaults(service.defaults),
});

/** Tarifas. Written from the built-in services the first time it is read. */
export const getRates = async (): Promise<Rates> => {
  const stored = await readJson<Rates>(ratesFile());

  if (stored && Array.isArray(stored.services)) return { services: stored.services.map(cleanService) };

  const rates = { services: DEFAULT_SERVICES };

  await writeJson(ratesFile(), rates);

  return rates;
};

const readQuotesFile = async (): Promise<QuotesFile> => {
  const stored = await readJson<Partial<QuotesFile>>(quotesFile());

  return {
    counters: stored?.counters && typeof stored.counters === 'object' ? stored.counters : {},
    quotes: Array.isArray(stored?.quotes) ? stored.quotes : [],
  };
};

/** Every quote, most recently changed first, with Vencido worked out for today. */
export const getQuotes = async (): Promise<Array<QuoteView>> => {
  const { quotes } = await readQuotesFile();
  const now = new Date();

  return quotes.map(quote => quoteView(quote, now)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
};

/**
 * Saves Tarifas as edited ("Guardar cambios"). Existing quotes keep their own copy of the concepts and values, so
 * nothing here changes them. A service that quotes still use cannot be removed.
 */
export const saveRates = async (rates: Rates): Promise<Rates> => {
  const services = (Array.isArray(rates?.services) ? rates.services : []).map(cleanService);
  const ids = new Set(services.map(service => service.id));

  if (!services.length) throw new Error('Tiene que quedar al menos un servicio.');

  if (services.some(service => !service.id || !service.name)) throw new Error('Cada servicio necesita un nombre.');

  if (ids.size !== services.length) throw new Error('Hay dos servicios con el mismo identificador.');

  const names = new Set(services.map(service => service.name.toLocaleLowerCase('es')));

  if (names.size !== services.length) throw new Error('Hay dos servicios con el mismo nombre.');

  const previous = (await getRates()).services.map(service => service.id);
  const removed = new Set(previous.filter(id => !ids.has(id)));
  const { quotes } = await readQuotesFile();
  const missing = quotes.find(quote => removed.has(quote.serviceId));

  if (missing) {
    throw new Error(`No puedes eliminar ${missing.serviceName}: tiene presupuestos (como el ${missing.number}).`);
  }

  const saved = { services };

  await writeJson(ratesFile(), saved);

  return saved;
};
