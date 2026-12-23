import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";

const createSchema = z.object({
  categoryId: z.string().uuid(),
  nameFr: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().min(1).max(120),
  descFr: z.string().trim().max(300).optional().default(""),
  descEn: z.string().trim().max(300).optional().default(""),
  priceCents: z.number().int().min(0).max(1000000),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  isAvailable: z.boolean().optional().default(true),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  nameFr: z.string().trim().min(1).max(120).optional(),
  nameEn: z.string().trim().min(1).max(120).optional(),
  descFr: z.string().trim().max(300).optional(),
  descEn: z.string().trim().max(300).optional(),
  priceCents: z.number().int().min(0).max(1000000).optional(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  isAvailable: z.boolean().optional(),
});

async function requireActiveAdmin() {
  const supabaseAuth = await createClient();
  const {
    data: { user },
  } = await supabaseAuth.auth.getUser();
  if (!user) return { ok: false as const, status: 401 };

  const adminDb = createAdminClient();
  const { data: adminRow } = await adminDb
    .from("admin_users")
    .select("id, is_active")
    .eq("id", user.id)
    .eq("is_active", true)
    .single();

  if (!adminRow) return { ok: false as const, status: 403 };
  return { ok: true as const, adminDb };
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${base || "item"}-${suffix}`;
}

export async function POST(request: Request) {
  try {
    const auth = await requireActiveAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: "Unauthorized" }, { status: auth.status });
    }

    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid menu item payload" }, { status: 400 });
    }

    const d = parsed.data;
    const { data, error } = await auth.adminDb
      .from("menu_items")
      .insert({
        category_id: d.categoryId,
        slug: slugify(d.nameEn || d.nameFr),
        name_fr: d.nameFr,
        name_en: d.nameEn,
        desc_fr: d.descFr,
        desc_en: d.descEn,
        price_cents: d.priceCents,
        image_url: d.imageUrl || null,
        is_available: d.isAvailable,
        is_active: true,
        sort_order: 99,
      })
      .select("id, name_fr, name_en, desc_fr, desc_en, price_cents, image_url, is_available")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Failed to create menu item" }, { status: 500 });
    }

    return NextResponse.json({ item: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireActiveAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: "Unauthorized" }, { status: auth.status });
    }

    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid menu update payload" }, { status: 400 });
    }

    const d = parsed.data;
    const updates: Record<string, unknown> = {};
    if (d.nameFr !== undefined) updates.name_fr = d.nameFr;
    if (d.nameEn !== undefined) updates.name_en = d.nameEn;
    if (d.descFr !== undefined) updates.desc_fr = d.descFr;
    if (d.descEn !== undefined) updates.desc_en = d.descEn;
    if (d.priceCents !== undefined) updates.price_cents = d.priceCents;
    if (d.imageUrl !== undefined) updates.image_url = d.imageUrl || null;
    if (d.isAvailable !== undefined) updates.is_available = d.isAvailable;

    const { data, error } = await auth.adminDb
      .from("menu_items")
      .update(updates)
      .eq("id", d.id)
      .select("id, name_fr, name_en, desc_fr, desc_en, price_cents, image_url, is_available")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Failed to update menu item" }, { status: 500 });
    }

    return NextResponse.json({ item: data });
  } catch {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}
