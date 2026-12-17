import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { formatMoney, formatShare, groupTotal, quoteTotals, subtotal, type PriceSettings } from './quote-math.ts';
import { BODA_GROUPS } from './quote-templates.ts';

const BODA: PriceSettings = {
  contingencyPct: 5,
  marginPct: 30,
  roundingStep: 100_000,
  discount: 0,
  vat: false,
  depositPct: 50,
};

describe('the wedding example in docs/cotizador.md', () => {
  const totals = quoteTotals(BODA_GROUPS, BODA);

  test('each rubro', () => {
    assert.deepEqual(totals.groups, [3_240_000, 1_300_000, 495_000, 630_000, 2_070_000, 1_700_000]);
  });

  test('costs', () => {
    assert.equal(totals.directCost, 9_435_000);
    assert.equal(totals.contingency, 471_750);
    assert.equal(totals.totalCost, 9_906_750);
  });

  test('price', () => {
    assert.equal(totals.margin, 2_972_025);
    assert.equal(totals.unroundedPrice, 12_878_775);
    assert.equal(totals.price, 12_900_000);
    assert.equal(totals.rounding, 21_225);
  });

  test('payments and what is left', () => {
    assert.equal(totals.deposit, 6_450_000);
    assert.equal(totals.balance, 6_450_000);
    assert.equal(totals.keep, 2_993_250);
    assert.equal(formatShare(totals.keepShare), '23 %');
    assert.equal(totals.vat, 0);
    assert.equal(totals.priceWithVat, 12_900_000);
  });
});

describe('rounding steps', () => {
  const at = (roundingStep: number) => quoteTotals(BODA_GROUPS, { ...BODA, roundingStep });

  test('none keeps the exact price', () => {
    assert.equal(at(0).price, 12_878_775);
    assert.equal(at(0).rounding, 0);
  });

  test('50.000', () => assert.equal(at(50_000).price, 12_900_000));
  test('500.000', () => assert.equal(at(500_000).price, 13_000_000));

  test('an exact multiple stays', () => {
    const totals = quoteTotals([{ concepts: [{ quantity: 1, unitValue: 1_000_000 }] }], {
      ...BODA,
      contingencyPct: 0,
      marginPct: 0,
    });

    assert.equal(totals.price, 1_000_000);
    assert.equal(totals.rounding, 0);
  });
});

describe('discount', () => {
  test('comes off before rounding and out of what is left', () => {
    const totals = quoteTotals(BODA_GROUPS, { ...BODA, discount: 500_000 });

    assert.equal(totals.unroundedPrice, 12_378_775);
    assert.equal(totals.price, 12_400_000);
    assert.equal(totals.rounding, 21_225);
    assert.equal(totals.keep, 2_972_025 + 21_225 - 500_000);
  });

  test('never makes the price negative', () => {
    const totals = quoteTotals([{ concepts: [{ quantity: 1, unitValue: 100 }] }], { ...BODA, discount: 1_000 });

    assert.equal(totals.price, 0);
    assert.equal(totals.keepShare, 0);
  });
});

describe('IVA', () => {
  test('19 % on top of the price, never inside it', () => {
    const totals = quoteTotals(BODA_GROUPS, { ...BODA, vat: true });

    assert.equal(totals.price, 12_900_000);
    assert.equal(totals.vat, 2_451_000);
    assert.equal(totals.priceWithVat, 15_351_000);
    assert.equal(totals.deposit, 6_450_000);
  });
});

describe('lines', () => {
  test('a quantity of 0 adds nothing (hospedaje)', () => {
    assert.equal(subtotal({ quantity: 0, unitValue: 220_000 }), 0);
  });

  test('bad numbers count as 0', () => {
    assert.equal(subtotal({ quantity: Number.NaN, unitValue: 5 }), 0);
    assert.equal(subtotal({ quantity: -2, unitValue: 5 }), 0);
  });

  test('an empty quote', () => {
    const totals = quoteTotals([], BODA);

    assert.equal(totals.price, 0);
    assert.equal(groupTotal({ concepts: [] }), 0);
  });
});

test('money as in Figma', () => {
  assert.equal(formatMoney(12_900_000), '$ 12.900.000');
  assert.equal(formatMoney(950_000), '$ 950.000');
  assert.equal(formatMoney(0), '$ 0');
});
