import type { Profile } from "@/types/domain";

export function assertAdmin(profile: Profile | undefined) {
  if (!profile || profile.role !== "admin") {
    throw new Error("Admin access is required.");
  }
}
