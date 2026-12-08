import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { getSession } from "@/lib/session";

export default async function PendingPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login");
  if (!profile) redirect("/onboarding");
  if (profile.status === "verified") redirect("/");
  const suspended = profile.status === "suspended";
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="font-display text-3xl font-bold">{suspended ? "Your account is paused" : "Thanks, " + profile.first_name + "!"}</h1>
      <p className="leading-relaxed text-muted">
        {suspended
          ? "An admin has paused your account after a report. Reply to your sign-in email if you think this is a mistake."
          : "We check that every member lives in Sugar Land or Richmond before they can post or help. This usually takes a day. You'll be able to sign in and get started once you're approved."}
      </p>
      {!suspended ? <Link href="/onboarding" className="btn-ghost self-start">Edit my details</Link> : null}
      <form action={signOut}><button className="text-sm text-muted underline" type="submit">Sign out</button></form>
    </div>
  );
}
