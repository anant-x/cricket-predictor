import { NextRequest, NextResponse } from "next/server";
import { hasSupabaseEnv, createSupabaseUserClient } from "@/lib/supabase/server";
import type { Outcome } from "@/types/domain";

export async function POST(request: NextRequest, { params }: { params: Promise<{ matchId: string }> }) {
  if (!hasSupabaseEnv()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }

  const authorization = request.headers.get("authorization");
  const accessToken = authorization?.replace(/^Bearer\s+/i, "");
  if (!accessToken) {
    return NextResponse.json({ error: "A Supabase access token is required." }, { status: 401 });
  }

  const { matchId } = await params;
  const body = (await request.json()) as { inningsId?: string; ballId?: string; outcome?: Outcome };
  if (!body.inningsId || !body.ballId || !body.outcome) {
    return NextResponse.json({ error: "inningsId, ballId and outcome are required." }, { status: 400 });
  }

  const supabase = createSupabaseUserClient(accessToken);
  const { data, error } = await supabase.rpc("score_ball", {
    p_match_id: matchId,
    p_innings_id: body.inningsId,
    p_ball_id: body.ballId,
    p_actual_outcome: body.outcome
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ result: data });
}
