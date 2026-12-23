"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInErr) {
        setError(signInErr.message);
        setLoading(false);
        return;
      }

      window.location.assign("/admin");
    } catch {
      setError("Unable to sign in.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0e0e0e] px-4 text-[#f7f3eb]">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-sm border border-white/15 bg-[#161616] p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#ff8a1f]">
              Fry The Kitchen
            </p>
            <h1 className="mt-1 text-xl font-bold">Admin Sign In</h1>
          </div>
          <Link
            href="/"
            className="border border-white/20 px-2.5 py-1 text-xs hover:border-[#ff8a1f]"
          >
            Storefront
          </Link>
        </div>

        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@frythekitchen.local"
          className="w-full border border-white/20 bg-[#0e0e0e] px-3 py-2 text-sm"
        />
        <input
          required
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full border border-white/20 bg-[#0e0e0e] px-3 py-2 text-sm"
        />

        {error && <p className="text-xs text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#ff8a1f] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#0e0e0e]"
        >
          {loading ? "..." : "Sign In"}
        </button>
      </form>
    </main>
  );
}
