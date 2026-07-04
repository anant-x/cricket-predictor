import { LeaderboardPage } from "@/components/leaderboard/LeaderboardPage";

export default async function MatchLeaderboardRoute({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  return <LeaderboardPage matchId={matchId} />;
}
