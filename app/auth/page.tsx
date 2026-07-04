"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CheckCircle2, LogIn, Pencil, UserRound } from "lucide-react";
import { useAppState } from "@/components/shared/AppStateProvider";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

const demoMatchId = "boundary-battle-2026-ind-aus";

export default function AuthPage() {
  const { currentProfile, hydrated, joinMatch, setCurrentUser, state, updateCurrentDisplayName } = useAppState();
  const fallbackMatch =
    state.matches.find((match) => match.id === state.activeMatchId) ??
    state.matches.find((match) => match.status === "live") ??
    state.matches[0];
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const selectedMatch = useMemo(
    () => state.matches.find((match) => match.id === selectedMatchId) ?? fallbackMatch,
    [fallbackMatch, selectedMatchId, state.matches]
  );
  const isJoinedToSelected =
    currentProfile?.role === "user" &&
    Boolean(selectedMatch) &&
    state.participants.some(
      (participant) => participant.matchId === selectedMatch.id && participant.userId === currentProfile.id
    );
  const [joinName, setJoinName] = useState("");
  const [renameValue, setRenameValue] = useState(currentProfile?.role === "user" ? currentProfile.displayName : "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const requestedMatchId = new URLSearchParams(window.location.search).get("matchId");
    if (requestedMatchId) {
      setSelectedMatchId(requestedMatchId);
    }
  }, []);

  useEffect(() => {
    if (!selectedMatchId && fallbackMatch) {
      setSelectedMatchId(fallbackMatch.id);
    }
  }, [fallbackMatch, selectedMatchId]);

  useEffect(() => {
    if (currentProfile?.role === "user") {
      setRenameValue(currentProfile.displayName);
      if (!isJoinedToSelected) {
        setJoinName(currentProfile.displayName);
      }
    }
  }, [currentProfile?.displayName, currentProfile?.role, isJoinedToSelected]);

  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!selectedMatch) {
      setError("Choose a match first.");
      return;
    }

    try {
      const sourceParam = new URLSearchParams(window.location.search).get("source");
      joinMatch(selectedMatch.id, joinName, sourceParam === "qr" ? "qr" : sourceParam === "link" ? "link" : "direct");
      setJoinName("");
      setNotice("You are in.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not join the match.");
    }
  };

  const rename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    try {
      updateCurrentDisplayName(renameValue);
      setNotice("Name updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update your name.");
    }
  };

  if (!hydrated) {
    return <LoadingSkeleton />;
  }

  const isRenameMode = Boolean(isJoinedToSelected);
  const continueMatchId = selectedMatch?.id ?? demoMatchId;

  return (
    <section className="mx-auto grid w-full max-w-xl gap-5">
      <div className="panel rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-pitch-orange text-[#08111E]">
            <LogIn size={20} aria-hidden />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-400">Participant access</p>
            <h1 className="text-2xl font-black text-white">
              {isRenameMode ? currentProfile?.displayName : "Join the match"}
            </h1>
          </div>
        </div>

        {notice ? (
          <div className="mt-5 rounded-lg border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-sm font-semibold text-emerald-100">
            {notice}
          </div>
        ) : null}

        {error ? (
          <div className="mt-5 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm font-semibold text-red-100">
            {error}
          </div>
        ) : null}

        <form className="mt-5 grid gap-3" onSubmit={isRenameMode ? rename : join}>
          <label className="grid gap-2 text-sm font-bold text-slate-200">
            Match
            <select
              value={selectedMatch?.id ?? ""}
              onChange={(event) => {
                setSelectedMatchId(event.target.value);
                setError("");
                setNotice("");
              }}
              className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none"
            >
              {state.matches.map((match) => (
                <option key={match.id} value={match.id}>
                  {match.teamA} vs {match.teamB}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-2 text-sm font-bold text-slate-200">
            {isRenameMode ? "Display name" : "Your name"}
            <span className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <UserRound size={16} className="text-slate-400" aria-hidden />
              <input
                value={isRenameMode ? renameValue : joinName}
                onChange={(event) => (isRenameMode ? setRenameValue(event.target.value) : setJoinName(event.target.value))}
                className="min-h-10 flex-1 bg-transparent text-white outline-none placeholder:text-slate-500"
                placeholder="Enter name"
                maxLength={40}
              />
            </span>
          </label>

          <button
            type="submit"
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-pitch-orange px-4 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a]"
          >
            {isRenameMode ? <Pencil size={16} aria-hidden /> : <CheckCircle2 size={16} aria-hidden />}
            {isRenameMode ? "Update Name" : "Join Match"}
          </button>
        </form>

        {currentProfile?.role === "user" ? (
          <button
            type="button"
            onClick={() => {
              setCurrentUser("");
              setNotice("");
              setError("");
              setJoinName("");
              setRenameValue("");
            }}
            className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10"
          >
            Log out player
          </button>
        ) : null}
      </div>

      <Link
        href={`/predict/${continueMatchId}`}
        className="mx-auto rounded-full bg-pitch-orange px-4 py-2 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a]"
      >
        Continue
      </Link>
    </section>
  );
}
