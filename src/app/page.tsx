import { Suspense } from "react";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { isKitchenOpenNow, type OpeningHoursMap } from "@/lib/hours";
import {
  StorefrontClient,
  type CategoryRow,
  type MenuItemRow,
} from "@/components/customer/StorefrontClient";

async function StorefrontLoader() {
  await connection();
  const supabase = createAdminClient();

  const [{ data: settings }, { data: categories }, { data: items }] = await Promise.all([
    supabase.from("restaurant_settings").select("*").eq("id", 1).single(),
    supabase
      .from("categories")
      .select("id, slug, name_fr, name_en")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("menu_items")
      .select(
        "id, slug, name_fr, name_en, desc_fr, desc_en, price_cents, image_url, is_available, category_id"
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  const defaultLocale = settings?.default_language === "en" ? "en" : "fr";
  const deliveryFeeCents = settings?.delivery_fee_cents ?? 130;
  const allowPreorders = settings?.allow_preorders ?? true;
  const timezone = settings?.timezone ?? "Africa/Lubumbashi";
  const isKitchenOpen = isKitchenOpenNow(
    settings?.opening_hours as Partial<OpeningHoursMap> | undefined,
    timezone
  );

  return (
    <StorefrontClient
      defaultLocale={defaultLocale}
      deliveryFeeCents={deliveryFeeCents}
      isKitchenOpen={isKitchenOpen}
      allowPreorders={allowPreorders}
      preorderNoticeFr={
        settings?.preorder_notice_fr ??
        "Cuisine fermee actuellement. Votre commande sera enregistree en precommande et confirmee a la reouverture."
      }
      preorderNoticeEn={
        settings?.preorder_notice_en ??
        "Kitchen is currently closed. Your order will be saved as a pre-order and confirmed when we reopen."
      }
      categories={(categories ?? []) as CategoryRow[]}
      items={(items ?? []) as MenuItemRow[]}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0e0e0e] px-4 py-12 text-sm text-[#f7f3eb]/75">
          Chargement du menu Fry The Kitchen...
        </main>
      }
    >
      <StorefrontLoader />
    </Suspense>
  );
}
