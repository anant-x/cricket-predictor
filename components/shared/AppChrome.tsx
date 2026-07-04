"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ShieldCheck, Trophy, UserRound } from "lucide-react";
import { useAppState } from "@/components/shared/AppStateProvider";

const demoMatchId = "boundary-battle-2026-ind-aus";

function matchIdFromPathname(pathname: string | null) {
  const [section, matchId] = (pathname ?? "").split("/").filter(Boolean);
  if ((section === "predict" || section === "admin" || section === "leaderboard") && matchId) {
    return matchId;
  }

  return "";
}

export function AppChrome() {
  const pathname = usePathname();
  const { currentProfile, state } = useAppState();
  const routeMatchId = matchIdFromPathname(pathname);
  const fallbackMatchId = state.matches.find((match) => match.status === "live")?.id ?? state.matches[0]?.id ?? demoMatchId;
  const sharedActiveMatchId = state.matches.some((match) => match.id === state.activeMatchId) ? state.activeMatchId : "";
  const activeMatchId = sharedActiveMatchId || routeMatchId || fallbackMatchId;
  const participantName = currentProfile?.role === "user" ? currentProfile.displayName : "";
  const accountLabel = currentProfile?.role === "admin" ? "Admin mode" : participantName || "Join match";
  const navItems = [
    { href: `/predict/${activeMatchId}`, label: "Predict", icon: Trophy, section: "predict" },
    { href: `/admin/${activeMatchId}`, label: "Admin", icon: ShieldCheck, section: "admin" },
    { href: `/leaderboard/${activeMatchId}`, label: "Board", icon: BarChart3, section: "leaderboard" }
  ];

  return (
    <header className="safe-shell sticky top-0 z-20 border-b border-white/10 bg-[#07111F]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 py-3">
        <Link href={`/predict/${activeMatchId}`} className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pitch-orange text-[#08111E]">
            <Trophy size={18} aria-hidden />
          </span>
          <span className="truncate">Boundary Battle</span>
        </Link>

        <nav className="ml-auto flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname?.startsWith(`/${item.section}`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
                  active ? "bg-white text-[#08111E]" : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={15} aria-hidden />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex w-full basis-full items-center gap-2 sm:w-auto sm:basis-auto">
          <Link
            href={`/auth?matchId=${activeMatchId}`}
            className="flex min-w-[184px] flex-1 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10 sm:w-48"
          >
            <UserRound size={15} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{accountLabel}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
