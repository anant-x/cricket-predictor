"use client";

import { FormEvent, useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { AdminPage } from "@/components/admin/AdminPage";
import { useAppState } from "@/components/shared/AppStateProvider";

export function AdminPasswordGate({
  matchId,
  passwordConfigured
}: {
  matchId: string;
  passwordConfigured: boolean;
}) {
  const { state, setCurrentUser } = useAppState();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({ password })
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Admin password was not accepted.");
      setSubmitting(false);
      return;
    }

    const adminProfile = state.profiles.find((profile) => profile.role === "admin");
    if (adminProfile) {
      setCurrentUser(adminProfile.id);
    }
    setUnlocked(true);
  };

  if (unlocked) {
    return <AdminPage matchId={matchId} adminAuthenticated />;
  }

  return (
    <section className="mx-auto grid w-full max-w-md gap-4">
      <div className="panel rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-pitch-orange text-[#08111E]">
            <ShieldCheck size={20} aria-hidden />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-400">Admin console</p>
            <h1 className="text-2xl font-black text-white">Password Required</h1>
          </div>
        </div>

        <form className="mt-5 grid gap-3" onSubmit={submit}>
          <label className="grid gap-2 text-sm font-bold text-slate-200">
            Admin password
            <span className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <LockKeyhole size={16} className="text-slate-400" aria-hidden />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={!passwordConfigured || submitting}
                className="min-h-9 flex-1 bg-transparent text-white outline-none placeholder:text-slate-500"
                placeholder={passwordConfigured ? "Enter password" : "ADMIN_PASSWORD missing"}
                autoComplete="current-password"
              />
            </span>
          </label>

          {error ? (
            <div className="rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm font-semibold text-red-100">
              {error}
            </div>
          ) : null}

          {!passwordConfigured ? (
            <div className="rounded-lg border border-pitch-orange/25 bg-pitch-orange/10 px-3 py-2 text-sm font-semibold text-pitch-orange">
              Set ADMIN_PASSWORD before using the admin console.
            </div>
          ) : null}

          <button
            type="submit"
            disabled={!passwordConfigured || !password || submitting}
            className="min-h-11 rounded-lg bg-pitch-orange px-4 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400"
          >
            {submitting ? "Checking" : "Unlock Admin"}
          </button>
        </form>
      </div>
    </section>
  );
}
