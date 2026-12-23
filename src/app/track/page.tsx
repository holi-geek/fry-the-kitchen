"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sun, Moon } from "lucide-react";
import { formatUsdFromCents } from "@/lib/pricing";

interface TrackedItem {
  item_name_fr: string;
  item_name_en: string;
  quantity: number;
  line_total_cents: number;
  item_note: string | null;
}

interface TrackedOrder {
  orderRef: string;
  locale: "fr" | "en";
  status: string;
  isPreorder: boolean;
  deliveryZoneName: string;
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  whatsappUrl: string | null;
  createdAt: string;
  items: TrackedItem[];
}

export default function TrackOrderPage() {
  const [locale, setLocale] = useState<"fr" | "en">("fr");
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [orderRef, setOrderRef] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("ftk_theme_v1");
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ftk_theme_v1", theme);
  }, [theme]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOrder(null);
    setLoading(true);

    try {
      const params = new URLSearchParams({ phone: phone.trim() });
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderRef.trim().toUpperCase())}?${params.toString()}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(
          locale === "fr"
            ? "Commande introuvable. Verifiez la reference et le telephone."
            : "Order not found. Check your reference and phone number."
        );
        return;
      }
      setOrder(data as TrackedOrder);
    } catch {
      setError(locale === "fr" ? "Erreur reseau." : "Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={theme === "light" ? "min-h-screen bg-[#f6f0e4] text-[#141414]" : "min-h-screen bg-[#0e0e0e] text-[#f7f3eb]"}>
      <header className="border-b border-white/15 px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link href="/" className="text-sm font-semibold text-[#ff8a1f]">
            {locale === "fr" ? "<- Retour au menu" : "<- Back to menu"}
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded border border-[#ff8a1f]/60 px-2.5 py-1 text-xs"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setLocale(locale === "fr" ? "en" : "fr")}
              className="rounded border border-white/25 px-2.5 py-1 text-xs"
            >
              {locale === "fr" ? "EN" : "FR"}
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="text-2xl font-bold text-[#ff8a1f]">
          {locale === "fr" ? "Suivi de commande" : "Order Tracking"}
        </h1>
        <p className="mt-1 text-xs text-[#f7f3eb]/75">
          {locale === "fr"
            ? "Entrez votre reference (ex: FTK-...) et votre numero WhatsApp."
            : "Enter your order reference (e.g. FTK-...) and WhatsApp phone number."}
        </p>

        <form onSubmit={handleLookup} className="mt-6 grid gap-3 sm:grid-cols-3">
          <input
            required
            type="text"
            value={orderRef}
            onChange={(e) => setOrderRef(e.target.value)}
            placeholder="FTK-261223-1234"
            className="border border-white/20 bg-[#161616] px-3 py-2 text-sm uppercase"
          />
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+243..."
            className="border border-white/20 bg-[#161616] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-[#ff8a1f] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#0e0e0e]"
          >
            {loading ? "..." : locale === "fr" ? "Verifier" : "Lookup"}
          </button>
        </form>

        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}

        {order && (
          <div className="mt-6 border border-white/15 bg-[#161616] p-5 space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="font-mono font-semibold text-[#ff8a1f]">
                  {order.orderRef}
                </p>
                <p className="text-xs text-[#f7f3eb]/70">
                  {order.isPreorder
                    ? locale === "fr"
                      ? "Precommande - confirmation a la reouverture"
                      : "Pre-order - confirmed when kitchen reopens"
                    : locale === "fr"
                      ? "Livraison uniquement"
                      : "Delivery only"}
                </p>
              </div>
              <span className="border border-white/25 px-2.5 py-1 font-mono text-xs uppercase">
                {order.status.replace(/_/g, " ")}
              </span>
            </div>

            <ul className="space-y-2 text-xs">
              {order.items.map((item, idx) => (
                <li key={idx} className="flex justify-between">
                  <span>
                    {item.quantity}x{" "}
                    {locale === "fr" ? item.item_name_fr : item.item_name_en}
                    {item.item_note ? ` (${item.item_note})` : ""}
                  </span>
                  <span className="font-mono">
                    {formatUsdFromCents(item.line_total_cents)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="border-t border-white/10 pt-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span>{locale === "fr" ? "Sous-total" : "Subtotal"}</span>
                <span className="font-mono">
                  {formatUsdFromCents(order.subtotalCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{locale === "fr" ? "Livraison" : "Delivery"}</span>
                <span className="font-mono">
                  {formatUsdFromCents(order.deliveryFeeCents)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#ff8a1f]">
                <span>Total</span>
                <span className="font-mono">
                  {formatUsdFromCents(order.totalCents)}
                </span>
              </div>
            </div>

            {order.whatsappUrl && (
              <a
                href={order.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block border border-[#ff8a1f] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#ff8a1f]"
              >
                {locale === "fr" ? "Ouvrir sur WhatsApp" : "Open in WhatsApp"}
              </a>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
