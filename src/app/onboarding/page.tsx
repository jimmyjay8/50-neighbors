import Link from "next/link";
import { redirect } from "next/navigation";
import { saveProfile, signOut } from "@/app/actions";
import { Notice } from "@/components/ui";
import { CITIES } from "@/lib/constants";
import { getSession } from "@/lib/session";

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/login");
  const { data: priv } = await supabase.from("profile_private").select("street_address, phone").eq("id", user.id).maybeSingle();
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">{profile ? "Edit your details" : "Join your neighbors"}</h1>
      <p className="text-muted">
        Only your first name, last initial, and neighborhood are shown to others. Your street address and phone are shared only with a neighbor you match with.
      </p>
      <Notice error={error} />
      <form action={saveProfile} className="card flex flex-col gap-4">
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="first_name" className="label">First name</label>
            <input id="first_name" name="first_name" required maxLength={40} defaultValue={profile?.first_name} className="field" autoComplete="given-name" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="last_initial" className="label">Last initial</label>
            <input id="last_initial" name="last_initial" maxLength={1} defaultValue={profile?.last_initial} className="field" />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="city" className="label">City</label>
          <select id="city" name="city" required defaultValue={profile?.city ?? ""} className="field">
            <option value="" disabled>Choose your city</option>
            {CITIES.map((c) => <option key={c} value={c}>{c}, TX</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="neighborhood" className="label">Neighborhood or subdivision</label>
          <input id="neighborhood" name="neighborhood" maxLength={60} placeholder="e.g. First Colony, Pecan Grove" defaultValue={profile?.neighborhood} className="field" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="street_address" className="label">Street address (private)</label>
          <input id="street_address" name="street_address" required maxLength={200} defaultValue={priv?.street_address} className="field" autoComplete="street-address" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="phone" className="label">Phone (optional, private)</label>
          <input id="phone" name="phone" type="tel" maxLength={30} defaultValue={priv?.phone} className="field" autoComplete="tel" />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="agree" required className="mt-1 size-5" defaultChecked={!!profile} />
          <span>I agree to the <Link href="/guidelines" className="underline">neighbor guidelines</Link> and understand payments are settled between neighbors, not through 50 Neighbors.</span>
        </label>
        <button className="btn" type="submit">{profile ? "Save" : "Send for verification"}</button>
      </form>
      <form action={signOut}><button className="text-sm text-muted underline" type="submit">Sign out</button></form>
    </div>
  );
}
