import { NextRequest, NextResponse } from "next/server";
import { getSharedState, replaceSharedState } from "@/lib/server/shared-state";
import type { AppState } from "@/types/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { state: await getSharedState() },
    {
      headers: {
        "cache-control": "no-store"
      }
    }
  );
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { state?: AppState; mode?: "replace" | "merge" };
  if (!body.state) {
    return NextResponse.json({ error: "Missing state payload." }, { status: 400 });
  }

  return NextResponse.json({ state: await replaceSharedState(body.state, body.mode ?? "replace") });
}
