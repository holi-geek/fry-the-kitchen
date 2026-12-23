import { Suspense } from "react";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import {
  AdminDashboardClient,
  type AdminCategoryOption,
  type AdminMenuRow,
  type AdminOrderRow,
} from "@/components/admin/AdminDashboardClient";

async function AdminLoader() {
  await connection();
  const adminDb = createAdminClient();

  const [{ data: orders }, { data: menuItems }, { data: categories }] =
    await Promise.all([
      adminDb
        .from("orders")
        .select(
          "id, order_ref, status, is_preorder, customer_name, customer_phone, delivery_address, total_cents, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(50),
      adminDb
        .from("menu_items")
        .select("id, name_fr, name_en, desc_fr, desc_en, price_cents, image_url, is_available")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      adminDb
        .from("categories")
        .select("id, name_fr, name_en")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
    ]);

  return (
    <AdminDashboardClient
      orders={(orders ?? []) as AdminOrderRow[]}
      menuItems={(menuItems ?? []) as AdminMenuRow[]}
      categories={(categories ?? []) as AdminCategoryOption[]}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0c0c0c] px-4 py-12 text-sm text-[#f6f0e4]/75">
          Loading admin console...
        </main>
      }
    >
      <AdminLoader />
    </Suspense>
  );
}
