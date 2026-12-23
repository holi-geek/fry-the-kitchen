"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Sun, Moon, Plus, Flame, ShieldCheck, Truck, Clock } from "lucide-react";
import { fr, type Dictionary } from "@/i18n/fr";
import { en } from "@/i18n/en";
import { formatUsdFromCents } from "@/lib/pricing";

export interface MenuItemRow {
  id: string;
  slug: string;
  name_fr: string;
  name_en: string;
  desc_fr: string;
  desc_en: string;
  price_cents: number;
  image_url: string | null;
  is_available: boolean;
  category_id: string;
}

export interface CategoryRow {
  id: string;
  slug: string;
  name_fr: string;
  name_en: string;
}

interface CartEntry {
  menuItemId: string;
  quantity: number;
  note: string;
}

interface Props {
  defaultLocale: "fr" | "en";
  deliveryFeeCents: number;
  isKitchenOpen: boolean;
  allowPreorders: boolean;
  preorderNoticeFr: string;
  preorderNoticeEn: string;
  categories: CategoryRow[];
  items: MenuItemRow[];
}

const CART_STORAGE_KEY = "ftk_cart_v1";
const LOCALE_STORAGE_KEY = "ftk_locale_v1";
const THEME_STORAGE_KEY = "ftk_theme_v1";

export function StorefrontClient({
  defaultLocale,
  deliveryFeeCents,
  isKitchenOpen,
  allowPreorders,
  preorderNoticeFr,
  preorderNoticeEn,
  categories,
  items,
}: Props) {
  const [locale, setLocale] = useState<"fr" | "en">(defaultLocale);
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    orderRef: string;
    isPreorder: boolean;
    whatsappUrl: string;
  } | null>(null);

  const dict: Dictionary = locale === "fr" ? fr : en;
  const isLight = theme === "light";

  useEffect(() => {
    const savedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (savedLocale === "fr" || savedLocale === "en") setLocale(savedLocale);
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartEntry[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // Ignore malformed storage.
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const minimal = cart.map(({ menuItemId, quantity, note }) => ({
      menuItemId,
      quantity,
      note,
    }));
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(minimal));
  }, [cart]);

  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const visibleItems = useMemo(() => {
    if (activeCategory === "all") return items;
    return items.filter((i) => i.category_id === activeCategory);
  }, [items, activeCategory]);

  const cartCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const subtotalCents = useMemo(() => {
    return cart.reduce((sum, entry) => {
      const item = itemById.get(entry.menuItemId);
      if (!item || !item.is_available) return sum;
      return sum + item.price_cents * entry.quantity;
    }, 0);
  }, [cart, itemById]);

  const totalCents = cart.length > 0 ? subtotalCents + deliveryFeeCents : 0;

  function addItem(menuItemId: string) {
    setCart((prev) => {
      const existing = prev.find((e) => e.menuItemId === menuItemId);
      if (existing) {
        return prev.map((e) =>
          e.menuItemId === menuItemId ? { ...e, quantity: e.quantity + 1 } : e
        );
      }
      return [...prev, { menuItemId, quantity: 1, note: "" }];
    });
  }

  function updateQty(menuItemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((e) =>
          e.menuItemId === menuItemId ? { ...e, quantity: e.quantity + delta } : e
        )
        .filter((e) => e.quantity > 0)
    );
  }

  function updateNote(menuItemId: string, note: string) {
    setCart((prev) =>
      prev.map((e) => (e.menuItemId === menuItemId ? { ...e, note } : e))
    );
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setReceipt(null);

    if (cart.length === 0) {
      setErrorMsg(dict.cart.empty);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          customerName,
          customerPhone,
          deliveryAddress,
          customerNote,
          items: cart,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Order failed");
        return;
      }
      setReceipt({
        orderRef: data.orderRef,
        isPreorder: Boolean(data.isPreorder),
        whatsappUrl: data.whatsappUrl,
      });
      setCart([]);
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      setErrorMsg("Network error while submitting order.");
    } finally {
      setSubmitting(false);
    }
  }

  const showPreorderBanner = !isKitchenOpen && allowPreorders;
  const featuredImage = items.find((i) => i.image_url)?.image_url ?? null;

  return (
    <div
      className={
        isLight
          ? "min-h-screen bg-[#fbf6ee] text-[#141414]"
          : "min-h-screen bg-[#0b0908] text-[#f7f2e9]"
      }
    >
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b0908]/95 text-[#f7f2e9] backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ff7b00] font-black text-[#0b0908]">
              F
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-extrabold tracking-tight">
                {dict.brand.name}
              </span>
              <span className="block text-[11px] text-[#ff9a3c]">
                {dict.brand.tagline}
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-[#f7f2e9]/80 md:flex">
            <a href="#menu" className="hover:text-[#ff7b00]">
              {dict.nav.menu}
            </a>
            <Link href="/track" className="hover:text-[#ff7b00]">
              {dict.nav.track}
            </Link>
            <Link href="/admin" className="hover:text-[#ff7b00]">
              {dict.nav.admin}
            </Link>
          </nav>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <a
              href="#cart"
              className="rounded-full bg-[#ff7b00] px-3.5 py-1.5 text-[#0b0908] hover:bg-[#ff9a3c]"
            >
              {dict.nav.cart} ({cartCount})
            </a>
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-full border border-white/20 p-1.5 text-[#f7f2e9] hover:border-[#ff7b00]"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setLocale(locale === "fr" ? "en" : "fr")}
              className="rounded-full border border-white/25 px-2.5 py-1.5 font-mono text-[#f7f2e9] hover:border-[#ff7b00]"
            >
              {locale === "fr" ? "EN" : "FR"}
            </button>
          </div>
        </div>
      </header>

      {showPreorderBanner && (
        <div className="bg-[#ff7b00] px-4 py-2 text-center text-xs font-semibold text-[#0b0908]">
          {locale === "fr" ? preorderNoticeFr : preorderNoticeEn}
        </div>
      )}

      <section className="relative overflow-hidden bg-[radial-gradient(circle_at_72%_35%,#6a2900_0%,#1b0d05_48%,#0b0908_100%)] text-[#f7f2e9]">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#ff7b00]/40 bg-[#ff7b00]/15 px-3.5 py-1 text-xs font-semibold text-[#ff9a3c]">
              <Flame className="h-3.5 w-3.5" />
              {dict.status.deliveryOnly} · {formatUsdFromCents(deliveryFeeCents)}
            </div>

            <h1 className="text-4xl font-black leading-[1.03] tracking-tight sm:text-6xl">
              {locale === "fr" ? (
                <>
                  Savourez.
                  <br />
                  Commandez.
                  <br />
                  <span className="text-[#ff9a3c]">Livré chaud.</span>
                </>
              ) : (
                <>
                  Crave It.
                  <br />
                  Order It.
                  <br />
                  <span className="text-[#ff9a3c]">Get It Hot.</span>
                </>
              )}
            </h1>

            <p className="max-w-lg text-sm text-[#f7f2e9]/75">
              {locale === "fr"
                ? "Tacos, pizzas et kebabs préparés à Goma (Q Katindo, 206 Ave Beni) avec confirmation directe sur WhatsApp."
                : "Tacos, pizzas and kebabs prepared in Goma (Q Katindo, 206 Ave Beni) with direct WhatsApp confirmation."}
            </p>

            <div className="flex flex-wrap gap-3">
              <a
                href="#menu"
                className="rounded-full bg-[#ff7b00] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#0b0908] hover:bg-[#ff9a3c]"
              >
                {locale === "fr" ? "Commander maintenant" : "Order Online"}
              </a>
              <Link
                href="/track"
                className="rounded-full border border-white/25 bg-white/5 px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[#f7f2e9] hover:border-[#ff7b00]"
              >
                {dict.nav.track}
              </Link>
            </div>

            <div className="flex flex-wrap gap-6 pt-2 text-xs text-[#f7f2e9]/80">
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#ff7b00]" />
                Mon-Sat Goma
              </span>
              <span className="flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-[#ff7b00]" />
                {formatUsdFromCents(deliveryFeeCents)} Delivery
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#ff7b00]" />
                WhatsApp Verified
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-[#ff7b00]/35 bg-[#160e08] shadow-2xl">
              {featuredImage ? (
                <img
                  src={featuredImage}
                  alt={dict.brand.name}
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center text-sm text-[#f7f2e9]/60">
                  {dict.brand.tagline}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <div
        id="menu"
        className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12"
      >
        <section className="space-y-6 lg:col-span-8">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                activeCategory === "all"
                  ? "bg-[#ff7b00] text-[#0b0908]"
                  : isLight
                    ? "border border-black/15 bg-white text-[#141414] hover:border-[#ff7b00]"
                    : "border border-white/15 bg-[#161311] text-[#f7f2e9] hover:border-[#ff7b00]"
              }`}
            >
              {locale === "fr" ? "Tout" : "All"} ({items.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                  activeCategory === cat.id
                    ? "bg-[#ff7b00] text-[#0b0908]"
                    : isLight
                      ? "border border-black/15 bg-white text-[#141414] hover:border-[#ff7b00]"
                      : "border border-white/15 bg-[#161311] text-[#f7f2e9] hover:border-[#ff7b00]"
                }`}
              >
                {locale === "fr" ? cat.name_fr : cat.name_en}
              </button>
            ))}
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => (
              <article
                key={item.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border shadow-sm ${
                  isLight
                    ? "border-black/10 bg-white text-[#141414]"
                    : "border-white/10 bg-[#161311] text-[#f7f2e9]"
                }`}
              >
                <div>
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={locale === "fr" ? item.name_fr : item.name_en}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center bg-[#ff7b00]/10 font-mono text-xs text-[#ff7b00]">
                      {dict.brand.name}
                    </div>
                  )}
                  <div className="p-4">
                    <h2 className="text-base font-extrabold">
                      {locale === "fr" ? item.name_fr : item.name_en}
                    </h2>
                    <p
                      className={`mt-1 text-xs ${
                        isLight ? "text-[#141414]/65" : "text-[#f7f2e9]/65"
                      }`}
                    >
                      {locale === "fr" ? item.desc_fr : item.desc_en}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 pb-4">
                  <span className="font-mono text-base font-black text-[#ff7b00]">
                    {formatUsdFromCents(item.price_cents)}
                  </span>
                  {item.is_available ? (
                    <button
                      type="button"
                      onClick={() => addItem(item.id)}
                      aria-label={dict.cart.addToCart}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ff7b00] text-[#0b0908] hover:bg-[#ff9a3c]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="rounded-full border border-black/15 px-3 py-1 text-[11px] opacity-60">
                      {dict.status.unavailable}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <aside
          id="cart"
          className={`h-fit rounded-2xl border p-5 lg:sticky lg:top-20 lg:col-span-4 ${
            isLight
              ? "border-black/10 bg-white text-[#141414]"
              : "border-white/10 bg-[#161311] text-[#f7f2e9]"
          }`}
        >
          <div className="flex items-center justify-between border-b border-current/10 pb-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#ff7b00]">
              {dict.nav.cart}
            </h2>
            <span className="font-mono text-xs opacity-70">USD ($)</span>
          </div>

          {receipt && (
            <div className="mt-4 space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
              <p className="font-mono font-bold text-emerald-600">
                {receipt.isPreorder ? "PRE-ORDER" : "ORDER"}: {receipt.orderRef}
              </p>
              <a
                href={receipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full bg-emerald-500 px-3.5 py-1.5 font-bold text-[#0b0908]"
              >
                {dict.cart.checkout}
              </a>
            </div>
          )}

          {cart.length === 0 ? (
            <p className="mt-4 text-xs opacity-70">{dict.cart.empty}</p>
          ) : (
            <form onSubmit={handleCheckout} className="mt-4 space-y-4">
              <div className="space-y-3">
                {cart.map((entry) => {
                  const item = itemById.get(entry.menuItemId);
                  if (!item) return null;
                  return (
                    <div key={entry.menuItemId} className="border-b border-current/10 pb-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          {locale === "fr" ? item.name_fr : item.name_en}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateQty(entry.menuItemId, -1)}
                            className="rounded border border-current/25 px-2 py-0.5 font-mono"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-mono">{entry.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(entry.menuItemId, 1)}
                            className="rounded border border-current/25 px-2 py-0.5 font-mono"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={entry.note}
                        onChange={(e) => updateNote(entry.menuItemId, e.target.value)}
                        placeholder={dict.cart.notePlaceholder}
                        className="mt-2 w-full rounded-lg border border-current/15 bg-transparent px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 text-xs">
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={locale === "fr" ? "Nom complet" : "Full name"}
                  className="w-full rounded-lg border border-current/15 bg-transparent px-3 py-2"
                />
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={locale === "fr" ? "Téléphone WhatsApp" : "WhatsApp phone"}
                  className="w-full rounded-lg border border-current/15 bg-transparent px-3 py-2"
                />
                <input
                  required
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder={
                    locale === "fr"
                      ? "Adresse de livraison à Goma"
                      : "Delivery address in Goma"
                  }
                  className="w-full rounded-lg border border-current/15 bg-transparent px-3 py-2"
                />
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder={locale === "fr" ? "Note générale" : "General note"}
                  className="w-full rounded-lg border border-current/15 bg-transparent px-3 py-2"
                />
              </div>

              <div className="space-y-1.5 border-t border-current/10 pt-3 text-xs">
                <div className="flex justify-between opacity-80">
                  <span>{dict.cart.subtotal}</span>
                  <span className="font-mono">{formatUsdFromCents(subtotalCents)}</span>
                </div>
                <div className="flex justify-between opacity-80">
                  <span>{dict.cart.delivery}</span>
                  <span className="font-mono">{formatUsdFromCents(deliveryFeeCents)}</span>
                </div>
                <div className="flex justify-between border-t border-current/10 pt-2 text-sm font-black text-[#ff7b00]">
                  <span>{dict.cart.total}</span>
                  <span className="font-mono">{formatUsdFromCents(totalCents)}</span>
                </div>
              </div>

              {errorMsg && <p className="text-xs text-red-500">{errorMsg}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#ff7b00] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-[#0b0908] hover:bg-[#ff9a3c] disabled:opacity-50"
              >
                {submitting ? "..." : dict.cart.checkout}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
