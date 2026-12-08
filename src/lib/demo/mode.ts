import { cookies } from "next/headers";
import { DEMO_COOKIE, type DemoRole } from "./client";

/** Demo mode runs with sample data and no Supabase project. */
export function isDemo() {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true" || !process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export async function demoRole(): Promise<DemoRole> {
  const v = (await cookies()).get(DEMO_COOKIE)?.value;
  return v === "admin" || v === "out" ? v : "neighbor";
}

export async function setDemoRole(role: DemoRole) {
  (await cookies()).set(DEMO_COOKIE, role, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 30 });
}
