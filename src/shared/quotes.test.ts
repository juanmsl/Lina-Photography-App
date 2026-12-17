import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { quoteTotals } from './quote-math.ts';
import { DEFAULT_SERVICE_DEFAULTS, DEFAULT_SERVICES } from './quote-templates.ts';
import {
  BLANK_SERVICE,
  clientName,
  clientShortName,
  conceptCount,
  fromTemplate,
  hasClientName,
  isWedding,
  formatQuoteNumber,
  nextQuoteNumber,
  quoteStatus,
} from './quotes.ts';

const pricing = {
  contingencyPct: 5,
  marginPct: 30,
  roundingStep: 100_000,
  discount: 0,
  vat: false,
  depositPct: 50,
  validityDays: 30,
};

describe('status', () => {
  const now = new Date('2026-12-16T12:00:00Z');

  test('a draft never expires', () => {
    assert.equal(quoteStatus({ status: 'draft', sentAt: null, pricing }, now), 'draft');
  });

  test('a sent quote within its validity is Enviado', () => {
    assert.equal(quoteStatus({ status: 'sent', sentAt: '2026-11-20T12:00:00Z', pricing }, now), 'sent');
  });

  test('a sent quote past its validity is Vencido', () => {
    assert.equal(quoteStatus({ status: 'sent', sentAt: '2026-11-10T12:00:00Z', pricing }, now), 'expired');
  });

  test('an accepted quote never expires', () => {
    assert.equal(quoteStatus({ status: 'accepted', sentAt: '2026-01-01T12:00:00Z', pricing }, now), 'accepted');
  });
});

test('numbering', () => {
  assert.equal(formatQuoteNumber(2026, 14), '2026-014');
  assert.equal(formatQuoteNumber(2027, 1), '2027-001');
  assert.equal(formatQuoteNumber(2027, 1234), '2027-1234');

  const first = nextQuoteNumber({}, 2026);
  const second = nextQuoteNumber(first.counters, 2026);
  const nextYear = nextQuoteNumber(second.counters, 2027);

  assert.equal(first.number, '2026-001');
  assert.equal(second.number, '2026-002');
  assert.equal(nextYear.number, '2027-001');
  assert.deepEqual(nextYear.counters, { 2026: 2, 2027: 1 });
});

test('client names', () => {
  const couple = {
    people: [
      { firstName: 'Ana', lastName: 'Gómez' },
      { firstName: 'Luis', lastName: 'Pardo' },
    ],
  };
  const company = { people: [{ firstName: 'Café Altura', lastName: '' }] };

  assert.equal(clientName(couple), 'Ana Gómez & Luis Pardo');
  assert.equal(clientShortName(couple), 'Ana & Luis');
  assert.equal(clientName(company), 'Café Altura');
  assert.equal(clientShortName({ people: [{ firstName: 'Valentina', lastName: 'Ruiz' }] }), 'Valentina Ruiz');
  assert.equal(clientName({ people: [] }), 'Sin cliente');
});

test('the services Tarifas starts with', () => {
  assert.deepEqual(
    DEFAULT_SERVICES.map(s => s.name),
    ['Boda', 'Retrato', 'Moda', 'Producto', 'Arquitectura', 'Paisaje', 'Naturaleza'],
  );
  assert.equal(conceptCount(DEFAULT_SERVICES[0].groups), 18);
  assert.equal(DEFAULT_SERVICES[0].groups.length, 6);
  assert.ok(DEFAULT_SERVICES.slice(1).every(s => s.groups.length === 0));
});

describe('a new quote from a template', () => {
  const boda = DEFAULT_SERVICES[0];

  test('copies the concepts with new ids and takes the defaults', () => {
    const part = fromTemplate(boda, DEFAULT_SERVICE_DEFAULTS);

    assert.equal(part.serviceId, 'boda');
    assert.equal(conceptCount(part.groups), 18);
    assert.notEqual(part.groups[0].id, boda.groups[0].id);
    assert.notEqual(part.groups[0].concepts[0].id, boda.groups[0].concepts[0].id);
    assert.equal(quoteTotals(part.groups, part.pricing).price, 12_900_000);
    assert.equal(part.pricing.discount, 0);
    assert.equal(part.pricing.vat, false);
  });

  test('changing the copy never touches the template', () => {
    const part = fromTemplate(boda, DEFAULT_SERVICE_DEFAULTS);

    part.groups[0].concepts[0].quantity = 99;
    assert.equal(boda.groups[0].concepts[0].quantity, 10);
  });

  test('"En blanco" has no concepts and the default values', () => {
    const part = fromTemplate(null, DEFAULT_SERVICE_DEFAULTS);

    assert.equal(part.serviceId, BLANK_SERVICE.id);
    assert.equal(part.serviceName, 'Sin plantilla');
    assert.deepEqual(part.groups, []);
    assert.equal(part.pricing.marginPct, 30);
  });
});

test('weddings and client names', () => {
  assert.ok(isWedding({ serviceId: 'boda', serviceName: 'Boda' }));
  assert.ok(isWedding({ serviceId: 'boda-1a2b', serviceName: 'Boda (copia)' }));
  assert.ok(!isWedding({ serviceId: 'retrato', serviceName: 'Retrato' }));
  assert.ok(!hasClientName({ people: [{ firstName: '  ', lastName: 'Gómez' }], email: '', whatsapp: '', source: '' }));
  assert.ok(hasClientName({ people: [{ firstName: 'Ana', lastName: '' }], email: '', whatsapp: '', source: '' }));
});
