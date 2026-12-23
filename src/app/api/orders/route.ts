import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { createOrderSchema } from "@/lib/validation";
import { calculateOrderTotals } from "@/lib/pricing";
import { buildWhatsAppOrderUrl } from "@/lib/whatsapp";
import { isKitchenOpenNow, type OpeningHoursMap } from "@/lib/hours";

function generateOrderRef(): string {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `FTK-${stamp}-${rand}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();

    const { data: settings, error: settingsErr } = await supabase
      .from("restaurant_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (settingsErr || !settings) {
      return NextResponse.json({ error: "Store settings unavailable" }, { status: 500 });
    }

    const isOpen = isKitchenOpenNow(
      settings.opening_hours as Partial<OpeningHoursMap>,
      settings.timezone
    );
    const isPreorder = !isOpen;
    if (isPreorder && !settings.allow_preorders) {
      return NextResponse.json(
        { error: "Kitchen is currently closed and pre-orders are disabled" },
        { status: 409 }
      );
    }

    let deliveryFeeCents: number = settings.delivery_fee_cents;
    let deliveryZoneId: string | null = null;
    let deliveryZoneNameSnapshot =
      input.locale === "fr" ? "Goma (Tarif unique)" : "Goma (Flat rate)";

    if (input.deliveryZoneId) {
      const { data: zone } = await supabase
        .from("delivery_zones")
        .select("id, name_fr, name_en, fee_cents, is_active")
        .eq("id", input.deliveryZoneId)
        .eq("is_active", true)
        .single();

      if (zone) {
        deliveryZoneId = zone.id;
        deliveryFeeCents = zone.fee_cents;
        deliveryZoneNameSnapshot = input.locale === "fr" ? zone.name_fr : zone.name_en;
      }
    }

    const requestedIds = [...new Set(input.items.map((i) => i.menuItemId))];
    const { data: dbItems, error: itemsErr } = await supabase
      .from("menu_items")
      .select("id, name_fr, name_en, price_cents, is_available, is_active")
      .in("id", requestedIds)
      .eq("is_active", true);

    if (itemsErr || !dbItems) {
      return NextResponse.json({ error: "Unable to verify menu items" }, { status: 500 });
    }

    const itemMap = new Map(dbItems.map((row) => [row.id, row]));
    const pricedLines = [];

    for (const reqItem of input.items) {
      const row = itemMap.get(reqItem.menuItemId);
      if (!row || !row.is_available) {
        return NextResponse.json(
          { error: "One or more selected items are unavailable" },
          { status: 409 }
        );
      }
      pricedLines.push({
        menuItemId: row.id,
        nameFr: row.name_fr,
        nameEn: row.name_en,
        unitPriceCents: row.price_cents,
        quantity: reqItem.quantity,
        lineTotalCents: row.price_cents * reqItem.quantity,
        note: reqItem.note,
      });
    }

    const totals = calculateOrderTotals(pricedLines, deliveryFeeCents);
    const orderRef = generateOrderRef();

    const whatsappUrl = buildWhatsAppOrderUrl({
      whatsappNumber: settings.whatsapp_number,
      locale: input.locale,
      orderRef,
      isPreorder,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      deliveryAddress: input.deliveryAddress,
      deliveryZoneName: deliveryZoneNameSnapshot,
      customerNote: input.customerNote,
      items: pricedLines,
      subtotalCents: totals.subtotalCents,
      deliveryFeeCents: totals.deliveryFeeCents,
      totalCents: totals.totalCents,
    });

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        order_ref: orderRef,
        fulfillment_type: "delivery",
        locale: input.locale,
        status: "pending_confirmation",
        is_preorder: isPreorder,
        customer_name: input.customerName,
        customer_phone: input.customerPhone,
        delivery_address: input.deliveryAddress,
        delivery_landmark: input.deliveryLandmark || null,
        delivery_zone_id: deliveryZoneId,
        delivery_zone_name_snapshot: deliveryZoneNameSnapshot,
        customer_note: input.customerNote || null,
        currency_code: "USD",
        subtotal_cents: totals.subtotalCents,
        delivery_fee_cents: totals.deliveryFeeCents,
        total_cents: totals.totalCents,
        payment_method: input.paymentMethod || null,
        payment_status: "unpaid",
        whatsapp_url: whatsappUrl,
      })
      .select("id, order_ref, status, is_preorder, total_cents, whatsapp_url")
      .single();

    if (orderErr || !order) {
      return NextResponse.json({ error: "Failed to save order" }, { status: 500 });
    }

    const snapshotRows = pricedLines.map((line) => ({
      order_id: order.id,
      menu_item_id: line.menuItemId,
      item_name_fr: line.nameFr,
      item_name_en: line.nameEn,
      unit_price_cents: line.unitPriceCents,
      quantity: line.quantity,
      line_total_cents: line.lineTotalCents,
      item_note: line.note || null,
    }));

    const { error: snapErr } = await supabase.from("order_items").insert(snapshotRows);
    if (snapErr) {
      return NextResponse.json({ error: "Failed to save order items" }, { status: 500 });
    }

    await supabase.from("order_status_history").insert({
      order_id: order.id,
      from_status: null,
      to_status: "pending_confirmation",
      reason: isPreorder ? "Created as after-hours pre-order" : "Created via delivery checkout",
    });

    return NextResponse.json(
      {
        orderRef: order.order_ref,
        status: order.status,
        isPreorder: order.is_preorder,
        totalCents: order.total_cents,
        whatsappUrl: order.whatsapp_url,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Unexpected order error" }, { status: 500 });
  }
}
