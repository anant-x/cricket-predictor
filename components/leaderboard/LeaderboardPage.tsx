"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowDown, ArrowUp, BarChart3, Minus, Trophy } from "lucide-react";
import { getLeaderboard, getMatch } from "@/lib/state/selectors";
import { useAppState } from "@/components/shared/AppStateProvider";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

function TrendIcon({ trend }: { trend: "up" | "down" | "same" }) {
  if (trend === "up") return <ArrowUp size={14} aria-label="Rank up" className="text-emerald-300" />;
  if (trend === "down") return <ArrowDown size={14} aria-label="Rank down" className="text-red-300" />;
  return <Minus size={14} aria-label="Rank unchanged" className="text-slate-400" />;
}

export function LeaderboardPage({ matchId }: { matchId?: string }) {
  const router = useRouter();
  const { state, hydrated, currentProfile } = useAppState();
  const match = matchId ? getMatch(state, matchId) : undefined;
  const entries = getLeaderboard(state, matchId);
  const fallbackMatchId =
    state.activeMatchId ||
    match?.id ||
    state.matches.find((candidate) => candidate.status === "live")?.id ||
    state.matches[0]?.id;

  useEffect(() => {
    if (!hydrated || !matchId || !state.activeMatchId || state.activeMatchId === matchId) {
      return;
    }

    router.replace(`/leaderboard/${state.activeMatchId}`);
  }, [hydrated, matchId, router, state.activeMatchId]);

  if (!hydrated) {
    return <LoadingSkeleton />;
  }

  if (matchId && state.activeMatchId && state.activeMatchId !== matchId) {
    return <LoadingSkeleton />;
  }

  if (matchId && !match) {
    return (
      <EmptyState
        title="Invalid match"
        body="The leaderboard could not find this match."
        href="/leaderboard/boundary-battle-2026-ind-aus"
        action="Open demo leaderboard"
      />
    );
  }

  return (
    <section className="mx-auto grid w-full max-w-4xl gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="pill border-blue-300/25 bg-blue-300/10 text-xs font-bold text-blue-200">
          <BarChart3 size={15} aria-hidden />
          {match ? "Match Leaderboard" : "Global Leaderboard"}
        </span>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/leaderboard/${fallbackMatchId ?? "boundary-battle-2026-ind-aus"}`}
            className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
              match ? "border-pitch-orange bg-pitch-orange text-[#08111E]" : "border-white/10 bg-white/5 text-slate-200"
            }`}
          >
            Match
          </Link>
          <Link
            href="/leaderboard"
            className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
              !match ? "border-pitch-orange bg-pitch-orange text-[#08111E]" : "border-white/10 bg-white/5 text-slate-200"
            }`}
          >
            Overall
          </Link>
        </div>
      </div>

      <div className="panel overflow-hidden rounded-lg">
        <div className="border-b border-white/10 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-400">{match?.tournamentName ?? "Tournament"}</p>
              <h1 className="mt-1 text-3xl font-black text-white">
                {match ? `${match.teamA} vs ${match.teamB}` : "Overall Standings"}
              </h1>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-full bg-pitch-orange text-[#08111E]">
              <Trophy size={22} aria-hidden />
            </div>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm font-semibold text-slate-300">No leaderboard entries yet.</div>
        ) : (
          <div className="divide-y divide-white/10">
            {entries.map((entry) => {
              const active = entry.userId === currentProfile?.id;
              return (
                <article
                  key={entry.userId}
                  className={`grid gap-3 p-4 sm:grid-cols-[72px_1fr_110px_110px_110px] sm:items-center ${
                    active ? "bg-pitch-orange/10" : "bg-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-black text-white">
                      #{entry.rank}
                    </span>
                    <TrendIcon trend={entry.trend} />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-base font-black text-white">{entry.name}</p>
                    <p className="text-xs font-semibold text-slate-400">
                      {entry.matchesPlayed ?? 0} match{entry.matchesPlayed === 1 ? "" : "es"} played
                    </p>
                  </div>

                  <div className="rounded-lg border border-white/10 bg-white/5 p-3 sm:text-center">
                    <p className="text-xs text-slate-400">Points</p>
                    <p className="text-xl font-black text-pitch-orange">{entry.points}</p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-white/5 p-3 sm:text-center">
                    <p className="text-xs text-slate-400">Correct</p>
                    <p className="text-xl font-black text-white">{entry.correctGuesses}</p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-white/5 p-3 sm:text-center">
                    <p className="text-xs text-slate-400">Accuracy</p>
                    <p className="text-xl font-black text-pitch-green">{entry.accuracy}%</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
