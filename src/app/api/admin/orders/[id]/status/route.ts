import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { adminOrderStatusSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const supabaseAuth = await createClient();
    const {
      data: { user },
    } = await supabaseAuth.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminDb = createAdminClient();
    const { data: adminUser } = await adminDb
      .from("admin_users")
      .select("id, is_active")
      .eq("id", user.id)
      .eq("is_active", true)
      .single();

    if (!adminUser) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = adminOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status payload" }, { status: 400 });
    }

    const { id } = await context.params;
    const { data: existing } = await adminDb
      .from("orders")
      .select("id, status")
      .eq("id", id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const { error: updateErr } = await adminDb
      .from("orders")
      .update({ status: parsed.data.status })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json({ error: "Status update failed" }, { status: 500 });
    }

    await adminDb.from("order_status_history").insert({
      order_id: id,
      from_status: existing.status,
      to_status: parsed.data.status,
      reason: parsed.data.reason || null,
      changed_by: adminUser.id,
    });

    return NextResponse.json({ id, status: parsed.data.status });
  } catch {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}
