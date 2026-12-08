import { NextRequest, NextResponse } from "next/server";
import { getSharedState, replaceSharedState } from "@/lib/server/shared-state";
import { ADMIN_SESSION_COOKIE, isValidAdminSessionCookie } from "@/lib/admin/password";
import { readStateUpdate } from "@/lib/state/state-update";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(
      { state: await getSharedState() },
      { headers: { "cache-control": "no-store" } }
    );
  } catch {
    return stateUnavailable();
  }
}

export async function POST(request: NextRequest) {
  const update = readStateUpdate(await request.json().catch(() => null));
  if (!update) {
    return NextResponse.json({ error: "Invalid state update." }, { status: 400 });
  }

  if (update.mode === "replace" && !isValidAdminSessionCookie(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "An admin session is required to replace shared state." }, { status: 401 });
  }

  try {
    return NextResponse.json({ state: await replaceSharedState(update.state, update.mode) });
  } catch {
    return stateUnavailable();
  }
}

function stateUnavailable() {
  return NextResponse.json(
    { error: "Shared state is temporarily unavailable." },
    { status: 503, headers: { "cache-control": "no-store" } }
  );
}
