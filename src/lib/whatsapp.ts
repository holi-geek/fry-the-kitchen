import { formatUsdFromCents } from "./pricing";

export interface WhatsAppOrderSummaryInput {
  whatsappNumber: string;
  locale: "fr" | "en";
  orderRef: string;
  isPreorder: boolean;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryZoneName: string;
  customerNote?: string;
  items: ReadonlyArray<{
    nameFr: string;
    nameEn: string;
    quantity: number;
    lineTotalCents: number;
    note?: string;
  }>;
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
}

export function buildWhatsAppOrderUrl(input: WhatsAppOrderSummaryInput): string {
  const isFr = input.locale === "fr";
  const lines: string[] = [];

  if (isFr) {
    lines.push(
      input.isPreorder
        ? `*Fry The Kitchen - Precommande (${input.orderRef})*`
        : `*Fry The Kitchen - Nouvelle commande (${input.orderRef})*`
    );
    lines.push("Mode : Livraison uniquement");
    lines.push(`Client : ${input.customerName} (${input.customerPhone})`);
    lines.push(`Adresse : ${input.deliveryAddress} - ${input.deliveryZoneName}`);
    lines.push("");
    for (const item of input.items) {
      const notePart = item.note ? ` [${item.note}]` : "";
      lines.push(
        `- ${item.quantity}x ${item.nameFr}${notePart} : ${formatUsdFromCents(item.lineTotalCents)}`
      );
    }
    lines.push("");
    lines.push(`Sous-total : ${formatUsdFromCents(input.subtotalCents)}`);
    lines.push(`Livraison : ${formatUsdFromCents(input.deliveryFeeCents)}`);
    lines.push(`*Total : ${formatUsdFromCents(input.totalCents)}*`);
    if (input.customerNote) {
      lines.push(`Note : ${input.customerNote}`);
    }
    if (input.isPreorder) {
      lines.push("Note : Confirmation a la reouverture de la cuisine.");
    }
  } else {
    lines.push(
      input.isPreorder
        ? `*Fry The Kitchen - Pre-order (${input.orderRef})*`
        : `*Fry The Kitchen - New Order (${input.orderRef})*`
    );
    lines.push("Fulfillment: Delivery only");
    lines.push(`Customer: ${input.customerName} (${input.customerPhone})`);
    lines.push(`Address: ${input.deliveryAddress} - ${input.deliveryZoneName}`);
    lines.push("");
    for (const item of input.items) {
      const notePart = item.note ? ` [${item.note}]` : "";
      lines.push(
        `- ${item.quantity}x ${item.nameEn}${notePart}: ${formatUsdFromCents(item.lineTotalCents)}`
      );
    }
    lines.push("");
    lines.push(`Subtotal: ${formatUsdFromCents(input.subtotalCents)}`);
    lines.push(`Delivery: ${formatUsdFromCents(input.deliveryFeeCents)}`);
    lines.push(`*Total: ${formatUsdFromCents(input.totalCents)}*`);
    if (input.customerNote) {
      lines.push(`Note: ${input.customerNote}`);
    }
    if (input.isPreorder) {
      lines.push("Note: Will be confirmed when the kitchen reopens.");
    }
  }

  const digitsOnly = input.whatsappNumber.replace(/\D/g, "");
  const encoded = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${digitsOnly}?text=${encoded}`;
}
