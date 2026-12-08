import Link from "next/link";
import { removeTask, resolveReport, setUserStatus } from "@/app/actions";
import { Notice } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/session";

type Member = {
  id: string;
  first_name: string;
  last_initial: string;
  city: string;
  neighborhood: string;
  status: string;
  created_at: string;
  profile_private: { street_address: string; phone: string } | null;
};

function StatusButton({ id, status, label, ghost }: { id: string; status: string; label: string; ghost?: boolean }) {
  return (
    <form action={setUserStatus}>
      <input type="hidden" name="user_id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={ghost ? "btn-ghost" : "btn"} type="submit">{label}</button>
    </form>
  );
}

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const memberCols = "id, first_name, last_initial, city, neighborhood, status, created_at, profile_private(street_address, phone)";

  const [{ data: pending }, { data: reports }, { data: tasks }, { count: verifiedCount }, { count: doneCount }] =
    await Promise.all([
      supabase.from("profiles").select(memberCols).eq("status", "pending").order("created_at").returns<Member[]>(),
      supabase
        .from("reports")
        .select("id, reason, created_at, task_id, reporter:profiles!reports_reporter_id_fkey(id, first_name, last_initial), reported:profiles!reports_reported_user_id_fkey(id, first_name, last_initial, status)")
        .eq("status", "open")
        .order("created_at")
        .returns<{
          id: string;
          reason: string;
          created_at: string;
          task_id: string | null;
          reporter: { id: string; first_name: string; last_initial: string } | null;
          reported: { id: string; first_name: string; last_initial: string; status: string } | null;
        }[]>(),
      supabase.from("tasks").select("id, title, city, status, created_at").in("status", ["open", "matched"]).order("created_at", { ascending: false }).limit(30),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "verified"),
      supabase.from("tasks").select("id", { count: "exact", head: true }).eq("status", "done"),
    ]);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-3xl font-bold">Admin</h1>
      <Notice error={error} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="card"><div className="text-2xl font-bold">{verifiedCount ?? 0}</div><div className="text-sm text-muted">Verified neighbors</div></div>
        <div className="card"><div className="text-2xl font-bold">{doneCount ?? 0}</div><div className="text-sm text-muted">Tasks completed</div></div>
        <div className="card"><div className="text-2xl font-bold">{pending?.length ?? 0}</div><div className="text-sm text-muted">Waiting for approval</div></div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Sign-ups to verify</h2>
        <p className="text-sm text-muted">Check that the address is a real Sugar Land or Richmond address before approving.</p>
        {pending?.length ? (
          pending.map((m) => (
            <div key={m.id} className="card flex flex-col gap-2">
              <span className="font-semibold">{displayName(m)} · {m.city}{m.neighborhood ? ` · ${m.neighborhood}` : ""}</span>
              <span className="text-sm">{m.profile_private?.street_address ?? "No address"}{m.profile_private?.phone ? ` · ${m.profile_private.phone}` : ""}</span>
              <span className="text-xs text-muted">Signed up {new Date(m.created_at).toLocaleDateString("en-US", { timeZone: "America/Chicago" })}</span>
              <div className="flex flex-wrap gap-2">
                <StatusButton id={m.id} status="verified" label="Approve" />
                <StatusButton id={m.id} status="suspended" label="Decline" ghost />
              </div>
            </div>
          ))
        ) : (
          <p className="text-muted">No one is waiting.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Open reports</h2>
        {reports?.length ? (
          reports.map((r) => (
            <div key={r.id} className="card flex flex-col gap-2">
              <p className="text-sm">“{r.reason}”</p>
              <span className="text-xs text-muted">
                From {r.reporter ? displayName(r.reporter) : "unknown"}
                {r.reported ? ` about ${displayName(r.reported)} (${r.reported.status})` : ""}
                {r.task_id ? <> · <Link className="underline" href={`/tasks/${r.task_id}`}>view task</Link></> : null}
              </span>
              <div className="flex flex-wrap gap-2">
                <form action={resolveReport}>
                  <input type="hidden" name="report_id" value={r.id} />
                  <button className="btn" type="submit">Mark resolved</button>
                </form>
                {r.reported && r.reported.status !== "suspended" ? (
                  <StatusButton id={r.reported.id} status="suspended" label={`Pause ${r.reported.first_name}`} ghost />
                ) : null}
                {r.task_id ? (
                  <form action={removeTask}>
                    <input type="hidden" name="task_id" value={r.task_id} />
                    <button className="btn-ghost" type="submit">Remove task</button>
                  </form>
                ) : null}
              </div>
            </div>
          ))
        ) : (
          <p className="text-muted">No open reports.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Live tasks</h2>
        {tasks?.length ? (
          <ul className="card flex flex-col divide-y divide-line p-0">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <Link className="underline" href={`/tasks/${t.id}`}>{t.title}</Link>
                <span className="shrink-0 text-muted">{t.city} · {t.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">No live tasks.</p>
        )}
      </section>
    </div>
  );
}
