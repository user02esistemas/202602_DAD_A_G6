export interface FefoLot {
  id: number;
  cantidadDisponible: number;
  fechaVencimiento: Date;
}

export interface FefoSegment {
  loteId: number;
  cantidad: number;
}

export interface DiscountPlan {
  medicamentoId: number;
  precioCents: number;
  segmentos: Array<{ cantidad: number }>;
}

export interface SaleDiscountRules {
  promotionProductId: number | null;
  promotionMinimumOtherProductsSubtotalCents: number;
  promotionPercentage: number;
  promotionMaximumUnits: number;
  seniorEligible: boolean;
  seniorPercentage: number;
}

export class InsufficientStockError extends Error {
  constructor() {
    super("Insufficient stock");
    this.name = "InsufficientStockError";
  }
}

export function toCents(amount: number) {
  return Math.round(amount * 100);
}

export function fromCents(amount: number) {
  return amount / 100;
}

export function peruTodayAsUtcDate(at = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "numeric",
    day: "numeric"
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
}

export function ageOnDate(dateOfBirth: Date, at = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "numeric",
    day: "numeric"
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value);
  let age = part("year") - dateOfBirth.getUTCFullYear();
  if (
    part("month") < dateOfBirth.getUTCMonth() + 1
    || (part("month") === dateOfBirth.getUTCMonth() + 1 && part("day") < dateOfBirth.getUTCDate())
  ) age -= 1;
  return age;
}

export function allocateCents(total: number, weights: number[]) {
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  if (total === 0 || weightTotal === 0) return weights.map(() => 0);

  let remaining = total;
  return weights.map((weight, index) => {
    const amount = index === weights.length - 1
      ? remaining
      : Math.min(remaining, Math.floor(total * weight / weightTotal));
    remaining -= amount;
    return amount;
  });
}

export function calculateSaleDiscounts(plans: DiscountPlan[], rules: SaleDiscountRules) {
  const promotionSegments = plans.map((plan) => plan.segmentos.map(() => 0));
  const subtotalBrutoCents = plans.reduce(
    (sum, plan) => sum + plan.precioCents * plan.segmentos.reduce((quantity, segment) => quantity + segment.cantidad, 0),
    0
  );
  const eligiblePromotionSubtotalCents = plans.reduce((sum, plan) =>
    plan.medicamentoId === rules.promotionProductId
      ? sum
      : sum + plan.precioCents * plan.segmentos.reduce((quantity, segment) => quantity + segment.cantidad, 0),
  0);

  let promotionUnitsRemaining = eligiblePromotionSubtotalCents >= rules.promotionMinimumOtherProductsSubtotalCents
    ? rules.promotionMaximumUnits
    : 0;
  for (const [planIndex, plan] of plans.entries()) {
    if (plan.medicamentoId !== rules.promotionProductId) continue;
    for (const [segmentIndex, segment] of plan.segmentos.entries()) {
      const discountedUnits = Math.min(segment.cantidad, promotionUnitsRemaining);
      promotionSegments[planIndex][segmentIndex] =
        Math.round(plan.precioCents * rules.promotionPercentage / 100) * discountedUnits;
      promotionUnitsRemaining -= discountedUnits;
    }
  }

  const promotionDiscountCents = promotionSegments.flat().reduce((sum, amount) => sum + amount, 0);
  const afterPromotionCents = subtotalBrutoCents - promotionDiscountCents;
  const seniorDiscountCents = rules.seniorEligible
    ? Math.round(afterPromotionCents * rules.seniorPercentage / 100)
    : 0;
  const planWeights = plans.map((plan, planIndex) => plan.segmentos.reduce(
    (sum, segment, segmentIndex) =>
      sum + plan.precioCents * segment.cantidad - promotionSegments[planIndex][segmentIndex],
    0
  ));
  const planSeniorDiscounts = allocateCents(seniorDiscountCents, planWeights);
  const seniorSegments = plans.map((plan, planIndex) => allocateCents(
    planSeniorDiscounts[planIndex],
    plan.segmentos.map((segment, segmentIndex) =>
      plan.precioCents * segment.cantidad - promotionSegments[planIndex][segmentIndex]
    )
  ));

  return {
    promotionSegments,
    seniorSegments,
    subtotalBrutoCents,
    promotionDiscountCents,
    seniorDiscountCents,
    totalDiscountCents: promotionDiscountCents + seniorDiscountCents,
    totalCents: subtotalBrutoCents - promotionDiscountCents - seniorDiscountCents
  };
}

export function planFefoConsumption(
  lots: readonly FefoLot[],
  quantity: number,
  asOf = new Date()
): FefoSegment[] {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("Quantity must be a positive safe integer");
  }

  const today = peruTodayAsUtcDate(asOf).getTime();
  const availableLots = lots
    .filter((lot) => lot.cantidadDisponible > 0 && lot.fechaVencimiento.getTime() >= today)
    .slice()
    .sort((left, right) =>
      left.fechaVencimiento.getTime() - right.fechaVencimiento.getTime() || left.id - right.id
    );

  if (availableLots.reduce((sum, lot) => sum + lot.cantidadDisponible, 0) < quantity) {
    throw new InsufficientStockError();
  }

  let remaining = quantity;
  return availableLots.flatMap((lot) => {
    if (remaining === 0) return [];
    const cantidad = Math.min(remaining, lot.cantidadDisponible);
    remaining -= cantidad;
    return [{ loteId: lot.id, cantidad }];
  });
}

export function mergeSaleItems(items: Array<{ medicamentoId: number; cantidad: number }>) {
  const quantities = new Map<number, number>();
  for (const item of items) {
    const cantidad = (quantities.get(item.medicamentoId) ?? 0) + item.cantidad;
    if (!Number.isSafeInteger(cantidad) || cantidad > 100_000) {
      throw new RangeError("Total quantity for a product is too large");
    }
    quantities.set(item.medicamentoId, cantidad);
  }
  return [...quantities].map(([medicamentoId, cantidad]) => ({ medicamentoId, cantidad }));
}

export function hashSaleRequest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
import { createHash } from "node:crypto";
