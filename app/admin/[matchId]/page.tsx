import { AdminPage } from "@/components/admin/AdminPage";
import { AdminPasswordGate } from "@/components/admin/AdminPasswordGate";
import {
  ADMIN_SESSION_COOKIE,
  isAdminPasswordConfigured,
  isValidAdminSessionCookie
} from "@/lib/admin/password";
import { cookies } from "next/headers";

export default async function AdminRoute({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const cookieStore = await cookies();
  const isUnlocked = isValidAdminSessionCookie(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);

  if (!isUnlocked) {
    return <AdminPasswordGate matchId={matchId} passwordConfigured={isAdminPasswordConfigured()} />;
  }

  return <AdminPage matchId={matchId} adminAuthenticated />;
}
