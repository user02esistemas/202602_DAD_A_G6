import assert from "node:assert/strict";
import test from "node:test";
import {
  ageOnDate,
  calculateSaleDiscounts,
  InsufficientStockError,
  mergeSaleItems,
  planFefoConsumption,
  peruTodayAsUtcDate,
  toCents
} from "./sales";

test("FEFO consumption takes the nearest expiry first and preserves tie order", () => {
  const asOf = new Date("2026-12-07T01:00:00.000Z");
  const segments = planFefoConsumption([
    { id: 3, cantidadDisponible: 4, fechaVencimiento: new Date("2027-01-01T00:00:00.000Z") },
    { id: 2, cantidadDisponible: 2, fechaVencimiento: new Date("2026-12-06T00:00:00.000Z") },
    { id: 1, cantidadDisponible: 3, fechaVencimiento: new Date("2026-12-06T00:00:00.000Z") },
    { id: 4, cantidadDisponible: 20, fechaVencimiento: new Date("2026-12-05T00:00:00.000Z") }
  ], 6, asOf);

  assert.deepEqual(segments, [
    { loteId: 1, cantidad: 3 },
    { loteId: 2, cantidad: 2 },
    { loteId: 3, cantidad: 1 }
  ]);
});

test("stock expiring today in Lima is sellable until the local day ends", () => {
  const afterUtcMidnight = new Date("2026-12-07T01:00:00.000Z");
  const todayInLima = peruTodayAsUtcDate(afterUtcMidnight);

  assert.equal(todayInLima.toISOString(), "2026-12-06T00:00:00.000Z");
  assert.deepEqual(
    planFefoConsumption([
      { id: 1, cantidadDisponible: 2, fechaVencimiento: todayInLima }
    ], 1, afterUtcMidnight),
    [{ loteId: 1, cantidad: 1 }]
  );
});

test("FEFO rejects insufficient eligible stock without consuming expired lots", () => {
  assert.throws(
    () => planFefoConsumption([
      { id: 1, cantidadDisponible: 10, fechaVencimiento: new Date("2026-12-05T00:00:00.000Z") }
    ], 1, new Date("2026-12-07T01:00:00.000Z")),
    InsufficientStockError
  );
});

test("duplicate product rows are merged before promotions and stock planning", () => {
  assert.deepEqual(mergeSaleItems([
    { medicamentoId: 7, cantidad: 2 },
    { medicamentoId: 4, cantidad: 1 },
    { medicamentoId: 7, cantidad: 3 }
  ]), [
    { medicamentoId: 7, cantidad: 5 },
    { medicamentoId: 4, cantidad: 1 }
  ]);
});

test("promotion and senior discounts are rounded to cents and allocated exactly", () => {
  const discounts = calculateSaleDiscounts([
    { medicamentoId: 1, precioCents: toCents(50), segmentos: [{ cantidad: 1 }] },
    { medicamentoId: 2, precioCents: toCents(16), segmentos: [{ cantidad: 1 }] }
  ], {
    promotionProductId: 2,
    promotionMinimumOtherProductsSubtotalCents: toCents(50),
    promotionPercentage: 50,
    promotionMaximumUnits: 1,
    seniorEligible: true,
    seniorPercentage: 5
  });

  assert.equal(discounts.subtotalBrutoCents, 6_600);
  assert.equal(discounts.promotionDiscountCents, 800);
  assert.equal(discounts.seniorDiscountCents, 290);
  assert.equal(discounts.totalDiscountCents, 1_090);
  assert.equal(discounts.totalCents, 5_510);
  assert.deepEqual(discounts.promotionSegments, [[0], [800]]);
  assert.deepEqual(discounts.seniorSegments, [[250], [40]]);
});

test("the promotional product does not count toward its own threshold", () => {
  const discounts = calculateSaleDiscounts([
    { medicamentoId: 2, precioCents: toCents(60), segmentos: [{ cantidad: 1 }] }
  ], {
    promotionProductId: 2,
    promotionMinimumOtherProductsSubtotalCents: toCents(50),
    promotionPercentage: 50,
    promotionMaximumUnits: 1,
    seniorEligible: false,
    seniorPercentage: 5
  });

  assert.equal(discounts.promotionDiscountCents, 0);
  assert.equal(discounts.totalCents, 6_000);
});

test("age eligibility follows the Peru calendar date and birthday", () => {
  const birth = new Date("1966-12-07T00:00:00.000Z");

  assert.equal(ageOnDate(birth, new Date("2026-12-07T01:00:00.000Z")), 59);
  assert.equal(ageOnDate(birth, new Date("2026-12-07T05:30:00.000Z")), 60);
});
