import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ ref: string }> }
) {
  try {
    const { ref } = await context.params;
    const url = new URL(request.url);
    const phoneParam = url.searchParams.get("phone")?.trim() ?? "";

    if (!ref || phoneParam.length < 7) {
      return NextResponse.json(
        { error: "Order reference and phone number are required" },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: order, error } = await supabase
      .from("orders")
      .select(
        "id, order_ref, fulfillment_type, locale, status, is_preorder, customer_phone, delivery_zone_name_snapshot, currency_code, subtotal_cents, delivery_fee_cents, total_cents, whatsapp_url, created_at"
      )
      .eq("order_ref", ref.trim().toUpperCase())
      .single();

    if (error || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (normalizePhone(order.customer_phone) !== normalizePhone(phoneParam)) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const { data: items } = await supabase
      .from("order_items")
      .select("item_name_fr, item_name_en, unit_price_cents, quantity, line_total_cents, item_note")
      .eq("order_id", order.id);

    return NextResponse.json({
      orderRef: order.order_ref,
      fulfillmentType: order.fulfillment_type,
      locale: order.locale,
      status: order.status,
      isPreorder: order.is_preorder,
      deliveryZoneName: order.delivery_zone_name_snapshot,
      currencyCode: order.currency_code,
      subtotalCents: order.subtotal_cents,
      deliveryFeeCents: order.delivery_fee_cents,
      totalCents: order.total_cents,
      whatsappUrl: order.whatsapp_url,
      createdAt: order.created_at,
      items: items ?? [],
    });
  } catch {
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }
}
