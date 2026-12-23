"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatUsdFromCents } from "@/lib/pricing";

export interface AdminOrderRow {
  id: string;
  order_ref: string;
  status: string;
  is_preorder: boolean;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  total_cents: number;
  created_at: string;
}

export interface AdminCategoryOption {
  id: string;
  name_fr: string;
  name_en: string;
}

export interface AdminMenuRow {
  id: string;
  name_fr: string;
  name_en: string;
  desc_fr: string;
  desc_en: string;
  price_cents: number;
  image_url: string | null;
  is_available: boolean;
}

const STATUSES = [
  "pending_confirmation",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;

export function AdminDashboardClient({
  orders: initialOrders,
  menuItems: initialMenu,
  categories,
}: {
  orders: AdminOrderRow[];
  menuItems: AdminMenuRow[];
  categories: AdminCategoryOption[];
}) {
  const router = useRouter();
  const [orders, setOrders] = useState(initialOrders);
  const [menuItems, setMenuItems] = useState(initialMenu);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    nameFr: "",
    nameEn: "",
    descFr: "",
    descEn: "",
    priceUsd: "",
    imageUrl: "",
  });
  const [newDraft, setNewDraft] = useState({
    categoryId: categories[0]?.id ?? "",
    nameFr: "",
    nameEn: "",
    descFr: "",
    descEn: "",
    priceUsd: "5.00",
    imageUrl: "",
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleStatusChange(orderId: string, nextStatus: string) {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(item: AdminMenuRow) {
    setEditingId(item.id);
    setEditDraft({
      nameFr: item.name_fr,
      nameEn: item.name_en,
      descFr: item.desc_fr ?? "",
      descEn: item.desc_en ?? "",
      priceUsd: (item.price_cents / 100).toFixed(2),
      imageUrl: item.image_url ?? "",
    });
    setFeedback(null);
  }

  async function handleUploadPhoto(file: File) {
    setBusyId("upload");
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setEditDraft((d) => ({ ...d, imageUrl: data.url }));
        setFeedback("Photo uploaded. Click Save to apply.");
      } else {
        setFeedback(data.error || "Upload failed.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function saveEdit(itemId: string) {
    const priceCents = Math.round(Number(editDraft.priceUsd) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0) {
      setFeedback("Invalid USD price.");
      return;
    }

    setBusyId(itemId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/menu", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: itemId,
          nameFr: editDraft.nameFr,
          nameEn: editDraft.nameEn,
          descFr: editDraft.descFr,
          descEn: editDraft.descEn,
          priceCents,
          imageUrl: editDraft.imageUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setMenuItems((prev) =>
          prev.map((m) => (m.id === itemId ? (data.item as AdminMenuRow) : m))
        );
        setEditingId(null);
        setFeedback("Menu item updated.");
      } else {
        setFeedback(data.error || "Update failed.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleAvailability(itemId: string, nextAvailable: boolean) {
    setBusyId(itemId);
    try {
      const res = await fetch("/api/admin/menu", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: itemId, isAvailable: nextAvailable }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setMenuItems((prev) =>
          prev.map((m) => (m.id === itemId ? (data.item as AdminMenuRow) : m))
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    const priceCents = Math.round(Number(newDraft.priceUsd) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0) {
      setFeedback("Invalid USD price.");
      return;
    }

    setBusyId("new");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: newDraft.categoryId,
          nameFr: newDraft.nameFr,
          nameEn: newDraft.nameEn,
          descFr: newDraft.descFr,
          descEn: newDraft.descEn,
          priceCents,
          imageUrl: newDraft.imageUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setMenuItems((prev) => [...prev, data.item as AdminMenuRow]);
        setNewDraft((prev) => ({
          ...prev,
          nameFr: "",
          nameEn: "",
          descFr: "",
          descEn: "",
          priceUsd: "5.00",
          imageUrl: "",
        }));
        setFeedback("Menu item added.");
      } else {
        setFeedback(data.error || "Create failed.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#0c0c0c] text-[#f6f0e4]">
      <header className="border-b border-[#f6f0e4]/15 px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#ff7b00]">
              Fry The Kitchen
            </p>
            <h1 className="text-lg font-bold">Kitchen Operations Console</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="border border-[#f6f0e4]/25 px-3 py-1.5 text-xs hover:border-[#ff7b00]"
            >
              Back to Home
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="border border-[#f6f0e4]/25 px-3 py-1.5 text-xs hover:border-[#ff7b00]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8">
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[#ff7b00]">
            Recent Orders ({orders.length})
          </h2>
          <div className="overflow-x-auto border border-[#f6f0e4]/15">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#f6f0e4]/15 bg-[#141414] text-[#f6f0e4]/75">
                <tr>
                  <th className="p-3">Ref</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Address</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-[#f6f0e4]/10">
                    <td className="p-3 font-mono">{order.order_ref}</td>
                    <td className="p-3">
                      {order.customer_name}
                      <div className="text-[#f6f0e4]/60">{order.customer_phone}</div>
                    </td>
                    <td className="p-3">{order.delivery_address}</td>
                    <td className="p-3 font-mono">
                      {formatUsdFromCents(order.total_cents)}
                    </td>
                    <td className="p-3">
                      {order.is_preorder ? "Pre-order" : "Delivery"}
                    </td>
                    <td className="p-3">
                      <select
                        disabled={busyId === order.id}
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value)}
                        className="border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-1 text-xs"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#ff7b00]">
              Menu Editor ({menuItems.length} Items)
            </h2>
            {feedback && <p className="text-xs text-[#ff9a3c]">{feedback}</p>}
          </div>

          <form
            onSubmit={handleCreateItem}
            className="grid gap-2 border border-[#f6f0e4]/15 bg-[#141414] p-4 text-xs sm:grid-cols-6"
          >
            <select
              value={newDraft.categoryId}
              onChange={(e) =>
                setNewDraft((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className="border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-2"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_fr}
                </option>
              ))}
            </select>
            <input
              required
              type="text"
              value={newDraft.nameFr}
              onChange={(e) =>
                setNewDraft((prev) => ({ ...prev, nameFr: e.target.value }))
              }
              placeholder="Nom FR"
              className="border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-2"
            />
            <input
              required
              type="text"
              value={newDraft.nameEn}
              onChange={(e) =>
                setNewDraft((prev) => ({ ...prev, nameEn: e.target.value }))
              }
              placeholder="Name EN"
              className="border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-2"
            />
            <input
              required
              type="number"
              step="0.01"
              min="0"
              value={newDraft.priceUsd}
              onChange={(e) =>
                setNewDraft((prev) => ({ ...prev, priceUsd: e.target.value }))
              }
              placeholder="USD"
              className="border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-2 font-mono"
            />
            <input
              type="text"
              value={newDraft.imageUrl}
              onChange={(e) =>
                setNewDraft((prev) => ({ ...prev, imageUrl: e.target.value }))
              }
              placeholder="/menu/dish.jpg"
              className="border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-2"
            />
            <button
              type="submit"
              disabled={busyId === "new"}
              className="bg-[#ff7b00] px-3 py-2 font-bold uppercase tracking-wider text-[#0c0c0c]"
            >
              Add Item
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {menuItems.map((item) => (
              <div
                key={item.id}
                className="border border-[#f6f0e4]/15 bg-[#141414] p-4 text-xs space-y-3"
              >
                {editingId === item.id ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editDraft.nameFr}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, nameFr: e.target.value }))
                      }
                      placeholder="Nom FR"
                      className="w-full border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-1.5"
                    />
                    <input
                      type="text"
                      value={editDraft.nameEn}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, nameEn: e.target.value }))
                      }
                      placeholder="Name EN"
                      className="w-full border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-1.5"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editDraft.priceUsd}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, priceUsd: e.target.value }))
                      }
                      placeholder="Price USD"
                      className="w-full border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-1.5 font-mono"
                    />
                    <input
                      type="text"
                      value={editDraft.imageUrl}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, imageUrl: e.target.value }))
                      }
                      placeholder="Image URL or upload below"
                      className="w-full border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-1.5"
                    />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadPhoto(f);
                      }}
                      className="w-full text-[11px] text-[#f6f0e4]/80"
                    />
                    <input
                      type="text"
                      value={editDraft.descFr}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, descFr: e.target.value }))
                      }
                      placeholder="Description FR"
                      className="w-full border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-1.5"
                    />
                    <input
                      type="text"
                      value={editDraft.descEn}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, descEn: e.target.value }))
                      }
                      placeholder="Description EN"
                      className="w-full border border-[#f6f0e4]/20 bg-[#0c0c0c] px-2 py-1.5"
                    />
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => saveEdit(item.id)}
                        className="bg-[#ff7b00] px-3 py-1.5 font-bold text-[#0c0c0c]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="border border-[#f6f0e4]/25 px-3 py-1.5"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{item.name_fr}</p>
                        <p className="text-[#f6f0e4]/65">
                          {item.name_en} - {formatUsdFromCents(item.price_cents)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          handleToggleAvailability(item.id, !item.is_available)
                        }
                        className={`border px-2 py-1 font-medium ${
                          item.is_available
                            ? "border-emerald-400/60 text-emerald-300"
                            : "border-[#f6f0e4]/20 text-[#f6f0e4]/50"
                        }`}
                      >
                        {item.is_available ? "Available" : "Sold out"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="border border-[#f6f0e4]/25 px-3 py-1 hover:border-[#ff7b00]"
                    >
                      Edit
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
