import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  first_name: string;
  last_initial: string;
  city: string;
  neighborhood: string;
  status: "pending" | "verified" | "suspended";
  is_admin: boolean;
  tasks_done: number;
};

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  return { supabase, user, profile };
}

/** Signed in, with a profile, and approved by an admin. */
export async function requireVerified() {
  const s = await getSession();
  if (!s.user) redirect("/login");
  if (!s.profile) redirect("/onboarding");
  if (s.profile.status !== "verified") redirect("/pending");
  return { ...s, user: s.user, profile: s.profile };
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s.user) redirect("/login");
  if (!s.profile?.is_admin) redirect("/");
  return { ...s, user: s.user, profile: s.profile };
}

export function displayName(p: { first_name: string; last_initial: string }) {
  return p.last_initial ? `${p.first_name} ${p.last_initial}.` : p.first_name;
}
