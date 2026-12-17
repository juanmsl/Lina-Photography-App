import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DEFAULT_SERVICES } from './quote-templates.ts';
import {
  clientName,
  clientShortName,
  conceptCount,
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
