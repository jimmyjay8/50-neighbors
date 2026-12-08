import { redirect } from "next/navigation";
import { enterDemo, sendMagicLink } from "@/app/actions";
import { isDemo } from "@/lib/demo/mode";
import { Notice } from "@/components/ui";
import { getSession } from "@/lib/session";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { user } = await getSession();
  if (user) redirect("/");
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const sent = sp.sent === "1";
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Neighbors helping neighbors</h1>
      <p className="text-base leading-relaxed text-muted">
        Ask for a hand with errands, borrow tools, or set up friendly check-ins with verified neighbors in Sugar Land and Richmond.
      </p>
      <Notice error={error} ok={sent ? "Check your email for a sign-in link. You can close this tab." : undefined} />
      {isDemo() ? (
        <div className="card flex flex-col gap-3">
          <p className="font-semibold">This is a demo with sample neighbors and tasks.</p>
          <form action={enterDemo}>
            <input type="hidden" name="role" value="neighbor" />
            <button className="btn w-full" type="submit">Try it as a neighbor</button>
          </form>
          <form action={enterDemo}>
            <input type="hidden" name="role" value="admin" />
            <button className="btn-ghost w-full" type="submit">Try the admin view</button>
          </form>
        </div>
      ) : (
      <form action={sendMagicLink} className="card flex flex-col gap-3">
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" />
        <button className="btn" type="submit">Email me a sign-in link</button>
        <p className="text-sm text-muted">No password needed. New here? The same link creates your account.</p>
      </form>
      )}
    </div>
  );
}
