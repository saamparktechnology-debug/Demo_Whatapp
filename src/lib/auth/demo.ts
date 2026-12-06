import type { User } from "@supabase/supabase-js";
import type { AccountRole } from "@/lib/auth/roles";

export const DEMO_COOKIE_NAME = "saampark_demo";

export function isDemoCookieEnabled(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim() === `${DEMO_COOKIE_NAME}=1`);
}

export function enableDemoMode(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${DEMO_COOKIE_NAME}=1; path=/; max-age=86400; SameSite=Lax`;
}

export function clearDemoMode(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${DEMO_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export const DEMO_USER: User = {
  id: "00000000-0000-4000-8000-000000000001",
  app_metadata: { provider: "demo" },
  user_metadata: { full_name: "Demo User" },
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00.000Z",
  email: "demo@saampark.app",
} as User;

export const DEMO_PROFILE = {
  id: "00000000-0000-4000-8000-000000000002",
  full_name: "Demo User",
  email: "demo@saampark.app",
  avatar_url: null,
  role: "admin",
  beta_features: [] as string[],
  account_id: "00000000-0000-4000-8000-000000000003",
  account_role: "admin" as AccountRole,
};

export const DEMO_ACCOUNT = {
  id: "00000000-0000-4000-8000-000000000003",
  name: "SAAMPARK Demo Workspace",
  default_currency: "INR",
};
