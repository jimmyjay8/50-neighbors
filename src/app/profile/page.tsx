import Link from "next/link";
import { signOut } from "@/app/actions";
import { displayName, requireVerified } from "@/lib/session";

export default async function ProfilePage() {
  const { supabase, profile } = await requireVerified();
  const { data: thanks } = await supabase
    .from("thanks")
    .select("id, note, from:profiles!thanks_from_id_fkey(first_name, last_initial)")
    .eq("to_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(20)
    .returns<{ id: string; note: string; from: { first_name: string; last_initial: string } | null }[]>();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex items-center gap-4">
        <div className="flex size-16 items-center justify-center rounded-full bg-brand font-display text-2xl font-bold text-white" aria-hidden="true">
          {profile.first_name.charAt(0)}
        </div>
        <div className="flex flex-col">
          <h1 className="font-display text-2xl font-bold">{displayName(profile)}</h1>
          <span className="text-sm text-muted">{profile.city}{profile.neighborhood ? ` · ${profile.neighborhood}` : ""}</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-sm font-semibold">
        <span className="rounded-lg bg-brand-soft px-3 py-1.5 text-brand-dark">Address verified</span>
        <span className="rounded-lg bg-[#eee9df] px-3 py-1.5">{profile.tasks_done} tasks helped</span>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Thank-you notes</h2>
        {thanks?.length ? (
          thanks.map((t) => (
            <p key={t.id} className="card text-sm">“{t.note}” · {t.from ? displayName(t.from) : "A neighbor"}</p>
          ))
        ) : (
          <p className="text-muted">Notes from neighbors you help will show up here.</p>
        )}
      </section>
      <div className="flex flex-wrap gap-3">
        <Link href="/onboarding" className="btn-ghost no-underline">Edit my details</Link>
        <form action={signOut}><button className="btn-ghost" type="submit">Sign out</button></form>
      </div>
    </div>
  );
}
