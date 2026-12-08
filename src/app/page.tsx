import Link from "next/link";
import { TaskCard, type TaskRow } from "@/components/ui";
import { CITIES, TASK_TYPES, isCity, isTaskType } from "@/lib/constants";
import { requireVerified } from "@/lib/session";

function filterHref(city: string, type: string) {
  const p = new URLSearchParams();
  if (city !== "all") p.set("city", city);
  if (type !== "all") p.set("type", type);
  const q = p.toString();
  return q ? `/?${q}` : "/";
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { supabase, profile } = await requireVerified();
  const sp = await searchParams;
  const city = isCity(sp.city) ? sp.city : "all";
  const type = isTaskType(sp.type) ? sp.type : "all";

  let query = supabase
    .from("tasks")
    .select("id, type, title, city, neighborhood, when_text, offer_amount, status")
    .eq("status", "open")
    .neq("requester_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (city !== "all") query = query.eq("city", city);
  if (type !== "all") query = query.eq("type", type);
  const { data: tasks } = await query.returns<TaskRow[]>();

  const pill = (active: boolean) =>
    `pill no-underline ${active ? "!border-brand !bg-brand !text-white" : ""}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Neighbors need a hand</h1>
        <Link href="/tasks/new" className="btn">Ask for help</Link>
      </div>
      <nav aria-label="Filter by city" className="flex flex-wrap gap-2">
        <Link href={filterHref("all", type)} className={pill(city === "all")} aria-current={city === "all" ? "true" : undefined}>Both cities</Link>
        {CITIES.map((c) => (
          <Link key={c} href={filterHref(c, type)} className={pill(city === c)} aria-current={city === c ? "true" : undefined}>{c}</Link>
        ))}
      </nav>
      <nav aria-label="Filter by kind of help" className="flex flex-wrap gap-2">
        <Link href={filterHref(city, "all")} className={pill(type === "all")} aria-current={type === "all" ? "true" : undefined}>All help</Link>
        {TASK_TYPES.map((t) => (
          <Link key={t.value} href={filterHref(city, t.value)} className={pill(type === t.value)} aria-current={type === t.value ? "true" : undefined}>{t.label}</Link>
        ))}
      </nav>
      {tasks && tasks.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {tasks.map((t) => <TaskCard key={t.id} task={t} />)}
        </div>
      ) : (
        <p className="card text-muted">No open tasks match right now. Check back soon, or post one of your own.</p>
      )}
    </div>
  );
}
