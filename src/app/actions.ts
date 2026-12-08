"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireVerified, getSession } from "@/lib/session";
import { clampOffer, isCity, isTaskType } from "@/lib/constants";
import { isDemo, setDemoRole } from "@/lib/demo/mode";

function text(form: FormData, key: string, max: number) {
  return String(form.get(key) ?? "").trim().slice(0, max);
}

function fail(path: string, message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}error=${encodeURIComponent(message)}`);
}

// ---------------------------------------------------------------------------
// Auth and onboarding
// ---------------------------------------------------------------------------

export async function enterDemo(form: FormData) {
  if (!isDemo()) redirect("/login");
  await setDemoRole(form.get("role") === "admin" ? "admin" : "neighbor");
  redirect(form.get("role") === "admin" ? "/admin" : "/");
}

export async function sendMagicLink(form: FormData) {
  if (isDemo()) {
    await setDemoRole("neighbor");
    redirect("/");
  }
  const email = text(form, "email", 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("/login", "Enter a valid email address.");
  const supabase = await createClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${site}/auth/callback` },
  });
  if (error) fail("/login", "We couldn't send the email. Please try again.");
  redirect("/login?sent=1");
}

export async function signOut() {
  if (isDemo()) {
    await setDemoRole("out");
    redirect("/login");
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function saveProfile(form: FormData) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/login");

  const firstName = text(form, "first_name", 40);
  const lastInitial = text(form, "last_initial", 1).toUpperCase();
  const city = text(form, "city", 20);
  const neighborhood = text(form, "neighborhood", 60);
  const street = text(form, "street_address", 200);
  const phone = text(form, "phone", 30);

  if (!firstName) fail("/onboarding", "Please add your first name.");
  if (!isCity(city)) fail("/onboarding", "The pilot is open to Sugar Land and Richmond only.");
  if (street.length < 3) fail("/onboarding", "Please add your street address so we can verify you live here.");
  if (form.get("agree") !== "on") fail("/onboarding", "Please agree to the neighbor guidelines.");

  const row = { id: user.id, first_name: firstName, last_initial: lastInitial, city, neighborhood };
  const { error } = profile
    ? await supabase.from("profiles").update(row).eq("id", user.id)
    : await supabase.from("profiles").insert(row);
  if (error) fail("/onboarding", "We couldn't save your profile. Please try again.");

  const { error: pErr } = await supabase
    .from("profile_private")
    .upsert({ id: user.id, street_address: street, phone });
  if (pErr) fail("/onboarding", "We couldn't save your address. Please try again.");

  redirect(profile?.status === "verified" ? "/profile" : "/pending");
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export async function createTask(form: FormData) {
  const { supabase, user, profile } = await requireVerified();
  const type = text(form, "type", 20);
  const title = text(form, "title", 120);
  const details = text(form, "details", 1000);
  const whenText = text(form, "when_text", 80);
  const itemCosts = text(form, "item_costs_note", 200);
  const offer = clampOffer(form.get("offer_amount"));

  if (!isTaskType(type)) fail("/tasks/new", "Pick a kind of help.");
  if (title.length < 5) fail("/tasks/new", "Describe the task in a short sentence (at least 5 characters).");

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      requester_id: user.id,
      type,
      title,
      details,
      city: profile.city,
      neighborhood: profile.neighborhood,
      when_text: whenText,
      offer_amount: offer,
      item_costs_note: itemCosts,
    })
    .select("id")
    .single();
  if (error || !data) fail("/tasks/new", "We couldn't post your task. Please try again.");
  revalidatePath("/");
  redirect(`/tasks/${data.id}`);
}

export async function cancelTask(form: FormData) {
  const { supabase, user } = await requireVerified();
  const id = text(form, "task_id", 40);
  await supabase.from("tasks").update({ status: "cancelled" }).eq("id", id).eq("requester_id", user.id);
  revalidatePath("/");
  redirect("/me");
}

export async function makeOffer(form: FormData) {
  const { supabase, user } = await requireVerified();
  const taskId = text(form, "task_id", 40);
  const note = text(form, "note", 300);
  const amount = clampOffer(form.get("amount"));
  const { error } = await supabase
    .from("offers")
    .insert({ task_id: taskId, helper_id: user.id, amount, note });
  if (error) fail(`/tasks/${taskId}`, "We couldn't send your offer. You may have already offered.");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}?offered=1`);
}

export async function withdrawOffer(form: FormData) {
  const { supabase, user } = await requireVerified();
  const taskId = text(form, "task_id", 40);
  await supabase
    .from("offers")
    .update({ status: "withdrawn" })
    .eq("task_id", taskId)
    .eq("helper_id", user.id)
    .eq("status", "pending");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}`);
}

export async function acceptOffer(form: FormData) {
  const { supabase } = await requireVerified();
  const taskId = text(form, "task_id", 40);
  const offerId = text(form, "offer_id", 40);
  const { error } = await supabase.rpc("accept_offer", { o: offerId });
  if (error) fail(`/tasks/${taskId}`, "We couldn't accept that offer.");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}`);
}

export async function completeTask(form: FormData) {
  const { supabase } = await requireVerified();
  const taskId = text(form, "task_id", 40);
  const { error } = await supabase.rpc("complete_task", { t: taskId });
  if (error) fail(`/tasks/${taskId}`, "We couldn't mark this task done.");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}`);
}

export async function sendMessage(form: FormData) {
  const { supabase, user } = await requireVerified();
  const taskId = text(form, "task_id", 40);
  const body = text(form, "body", 1000);
  if (!body) redirect(`/tasks/${taskId}`);
  const { error } = await supabase.from("messages").insert({ task_id: taskId, sender_id: user.id, body });
  if (error) fail(`/tasks/${taskId}`, "We couldn't send your message.");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}#chat`);
}

export async function sendThanks(form: FormData) {
  const { supabase, user } = await requireVerified();
  const taskId = text(form, "task_id", 40);
  const toId = text(form, "to_id", 40);
  const note = text(form, "note", 300);
  if (!note) fail(`/tasks/${taskId}`, "Write a short thank-you first.");
  const { error } = await supabase.from("thanks").insert({ task_id: taskId, from_id: user.id, to_id: toId, note });
  if (error) fail(`/tasks/${taskId}`, "You've already said thanks on this task.");
  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}`);
}

export async function fileReport(form: FormData) {
  const { supabase, user } = await getSession();
  if (!user) redirect("/login");
  const taskId = text(form, "task_id", 40) || null;
  const reportedUser = text(form, "reported_user_id", 40) || null;
  const reason = text(form, "reason", 1000);
  const back = taskId ? `/tasks/${taskId}` : "/";
  if (reason.length < 3) fail(back, "Tell us briefly what happened.");
  const { error } = await supabase
    .from("reports")
    .insert({ reporter_id: user.id, task_id: taskId, reported_user_id: reportedUser, reason });
  if (error) fail(back, "We couldn't send your report. Please try again.");
  redirect(`${back}${back.includes("?") ? "&" : "?"}reported=1`);
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function setUserStatus(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(form, "user_id", 40);
  const status = text(form, "status", 20);
  if (!["pending", "verified", "suspended"].includes(status)) fail("/admin", "Unknown status.");
  const { error } = await supabase.from("profiles").update({ status }).eq("id", id);
  if (error) fail("/admin", "Couldn't update that neighbor.");
  revalidatePath("/admin");
  redirect("/admin");
}

export async function resolveReport(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(form, "report_id", 40);
  await supabase.from("reports").update({ status: "resolved" }).eq("id", id);
  revalidatePath("/admin");
  redirect("/admin");
}

export async function removeTask(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(form, "task_id", 40);
  await supabase.from("tasks").update({ status: "removed" }).eq("id", id);
  revalidatePath("/");
  revalidatePath("/admin");
  redirect("/admin");
}
