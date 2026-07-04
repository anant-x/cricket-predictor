import { PredictionPage } from "@/components/prediction/PredictionPage";

export default async function PredictRoute({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  return <PredictionPage matchId={matchId} />;
}
