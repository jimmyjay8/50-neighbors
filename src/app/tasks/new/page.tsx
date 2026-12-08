import { createTask } from "@/app/actions";
import { Notice, PillGroup } from "@/components/ui";
import { OFFER_PRESETS, TASK_TYPES, payLabel } from "@/lib/constants";
import { requireVerified } from "@/lib/session";

export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  const { profile } = await requireVerified();
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Ask for help</h1>
      <Notice error={error} />
      <form action={createTask} className="card flex flex-col gap-5">
        <PillGroup name="type" legend="What kind of help?" defaultValue="errand" options={TASK_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
        <div className="flex flex-col gap-1">
          <label htmlFor="title" className="label">Describe it in a sentence</label>
          <input id="title" name="title" required minLength={5} maxLength={120} placeholder="e.g. Pick up groceries from H-E-B" className="field" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="details" className="label">Details (optional)</label>
          <textarea id="details" name="details" rows={3} maxLength={1000} className="field" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="when_text" className="label">When</label>
          <input id="when_text" name="when_text" maxLength={80} placeholder="e.g. Tomorrow, 10 AM to noon" className="field" />
        </div>
        <PillGroup name="offer_amount" legend="What you'll offer (a suggestion, $50 max)" defaultValue="0" options={OFFER_PRESETS.map((a) => ({ value: String(a), label: payLabel(a) }))} />
        <div className="flex flex-col gap-1">
          <label htmlFor="item_costs_note" className="label">Item costs to pay back (optional)</label>
          <input id="item_costs_note" name="item_costs_note" maxLength={200} placeholder="e.g. Groceries, about $60, paid back with receipt" className="field" />
        </div>
        <p className="text-sm text-muted">
          Posting in {profile.city}{profile.neighborhood ? ` · ${profile.neighborhood}` : ""}. Only your first name and neighborhood show until you pick a helper.
        </p>
        <button className="btn" type="submit">Post task</button>
      </form>
    </div>
  );
}
