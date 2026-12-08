import { TaskCard, type TaskRow } from "@/components/ui";
import { payLabel } from "@/lib/constants";
import { requireVerified } from "@/lib/session";

const statusText: Record<string, string> = {
  open: "Open · waiting for offers",
  matched: "Matched · in progress",
  done: "Done",
  cancelled: "Cancelled",
  removed: "Removed by admin",
};

export default async function MyTasksPage() {
  const { supabase, user } = await requireVerified();
  const cols = "id, type, title, city, neighborhood, when_text, offer_amount, status";
  const [{ data: posted }, { data: helping }, { data: offers }] = await Promise.all([
    supabase.from("tasks").select(cols).eq("requester_id", user.id).order("created_at", { ascending: false }).returns<TaskRow[]>(),
    supabase.from("tasks").select(cols).eq("helper_id", user.id).order("created_at", { ascending: false }).returns<TaskRow[]>(),
    supabase
      .from("offers")
      .select("amount, status, tasks(" + cols + ")")
      .eq("helper_id", user.id)
      .eq("status", "pending")
      .returns<{ amount: number; status: string; tasks: TaskRow | null }[]>(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">My tasks</h1>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Posted by me</h2>
        {posted?.length ? posted.map((t) => <TaskCard key={t.id} task={t} note={statusText[t.status]} />) : <p className="text-muted">Nothing posted yet.</p>}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">I&apos;m helping</h2>
        {helping?.length ? helping.map((t) => <TaskCard key={t.id} task={t} note={statusText[t.status]} />) : <p className="text-muted">No matched tasks yet.</p>}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Offers waiting for an answer</h2>
        {offers?.filter((o) => o.tasks).length
          ? offers.filter((o) => o.tasks).map((o) => <TaskCard key={o.tasks!.id} task={o.tasks!} note={`You offered ${payLabel(o.amount)}`} />)
          : <p className="text-muted">No pending offers.</p>}
      </section>
    </div>
  );
}
