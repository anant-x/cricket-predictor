import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "boundary_battle_admin";

const SESSION_PAYLOAD = "boundary-battle-admin-session-v1";

function adminPassword() {
  return process.env.ADMIN_PASSWORD?.trim();
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest();
}

function sessionValue(password: string) {
  return createHmac("sha256", password).update(SESSION_PAYLOAD).digest("hex");
}

function safeEqual(left: string, right: string) {
  const leftDigest = sha256(left);
  const rightDigest = sha256(right);
  return timingSafeEqual(leftDigest, rightDigest);
}

export function isAdminPasswordConfigured() {
  return Boolean(adminPassword());
}

export function isValidAdminPassword(candidate: string) {
  const expected = adminPassword();
  if (!expected) {
    return false;
  }

  return safeEqual(candidate, expected);
}

export function createAdminSessionCookieValue() {
  const password = adminPassword();
  if (!password) {
    throw new Error("ADMIN_PASSWORD is not configured.");
  }

  return sessionValue(password);
}

export function isValidAdminSessionCookie(value: string | undefined) {
  const password = adminPassword();
  if (!password || !value) {
    return false;
  }

  return safeEqual(value, sessionValue(password));
}
