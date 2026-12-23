export interface PricedLineItem {
  menuItemId: string;
  nameFr: string;
  nameEn: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  note: string;
}

export interface OrderTotals {
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
}

export function calculateOrderTotals(
  items: ReadonlyArray<{ unitPriceCents: number; quantity: number }>,
  deliveryFeeCents: number
): OrderTotals {
  if (deliveryFeeCents < 0 || !Number.isInteger(deliveryFeeCents)) {
    throw new Error("Invalid delivery fee cents");
  }

  let subtotalCents = 0;
  for (const item of items) {
    if (
      item.unitPriceCents < 0 ||
      !Number.isInteger(item.unitPriceCents) ||
      item.quantity <= 0 ||
      !Number.isInteger(item.quantity)
    ) {
      throw new Error("Invalid line item pricing or quantity");
    }
    subtotalCents += item.unitPriceCents * item.quantity;
  }

  return {
    subtotalCents,
    deliveryFeeCents,
    totalCents: subtotalCents + deliveryFeeCents,
  };
}

export function formatUsdFromCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
