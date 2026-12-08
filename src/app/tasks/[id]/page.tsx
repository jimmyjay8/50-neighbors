import Link from "next/link";
import { notFound } from "next/navigation";
import {
  acceptOffer,
  cancelTask,
  completeTask,
  fileReport,
  makeOffer,
  sendMessage,
  sendThanks,
  withdrawOffer,
} from "@/app/actions";
import { Notice, PayChip, PillGroup, TypeChip } from "@/components/ui";
import { OFFER_PRESETS, payLabel } from "@/lib/constants";
import { displayName, requireVerified } from "@/lib/session";

type Person = { id: string; first_name: string; last_initial: string; neighborhood: string; tasks_done: number };

type Task = {
  id: string;
  type: string;
  title: string;
  details: string;
  city: string;
  neighborhood: string;
  when_text: string;
  offer_amount: number;
  item_costs_note: string;
  status: string;
  requester_id: string;
  helper_id: string | null;
  agreed_amount: number | null;
  requester: Person | null;
  helper: Person | null;
};

const PERSON = "id, first_name, last_initial, neighborhood, tasks_done";

export default async function TaskPage({ params, searchParams }: PageProps<"/tasks/[id]">) {
  const { supabase, user } = await requireVerified();
  const { id } = await params;
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const ok = sp.offered
    ? "Offer sent. You'll see it under My tasks, and here, once they pick a helper."
    : sp.reported
      ? "Thanks for letting us know. An admin will review your report."
      : undefined;

  const { data: task } = await supabase
    .from("tasks")
    .select(
      `id, type, title, details, city, neighborhood, when_text, offer_amount, item_costs_note, status,
       requester_id, helper_id, agreed_amount,
       requester:profiles!tasks_requester_id_fkey(${PERSON}),
       helper:profiles!tasks_helper_id_fkey(${PERSON})`,
    )
    .eq("id", id)
    .maybeSingle<Task>();
  if (!task) notFound();

  const isRequester = task.requester_id === user.id;
  const isHelper = task.helper_id === user.id;
  const isParty = isRequester || isHelper;
  const matched = task.status === "matched" || task.status === "done";
  const other = isRequester ? task.helper : task.requester;

  const [{ data: myOffer }, { data: offers }, { data: contact }, { data: messages }, { data: thanks }] =
    await Promise.all([
      supabase.from("offers").select("amount, status").eq("task_id", id).eq("helper_id", user.id).maybeSingle(),
      isRequester && task.status === "open"
        ? supabase
            .from("offers")
            .select(`id, amount, note, helper:profiles!offers_helper_id_fkey(${PERSON})`)
            .eq("task_id", id)
            .eq("status", "pending")
            .order("created_at")
            .returns<{ id: string; amount: number; note: string; helper: Person | null }[]>()
        : Promise.resolve({ data: null }),
      isParty && matched
        ? supabase.rpc("get_match_contact", { t: id }).maybeSingle<{ first_name: string; street_address: string; phone: string }>()
        : Promise.resolve({ data: null }),
      isParty && matched
        ? supabase.from("messages").select("id, sender_id, body, created_at").eq("task_id", id).order("created_at")
        : Promise.resolve({ data: null }),
      supabase.from("thanks").select("id, from_id, note").eq("task_id", id),
    ]);

  const iThanked = thanks?.some((t) => t.from_id === user.id);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <Link href="/" className="btn-ghost self-start no-underline">← All tasks</Link>
      <Notice error={error} ok={ok} />

      <div className="flex items-center justify-between">
        <TypeChip type={task.type} />
        <PayChip amount={task.agreed_amount ?? task.offer_amount} />
      </div>
      <h1 className="font-display text-2xl font-bold leading-tight">{task.title}</h1>
      {task.details ? <p className="whitespace-pre-line leading-relaxed">{task.details}</p> : null}

      <dl className="card grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="font-semibold">When</dt>
        <dd>{task.when_text || "Flexible"}</dd>
        <dt className="font-semibold">Area</dt>
        <dd>{task.city}{task.neighborhood ? ` · ${task.neighborhood}` : ""}</dd>
        {task.item_costs_note ? (
          <>
            <dt className="font-semibold">Item costs</dt>
            <dd>{task.item_costs_note} (paid back separately)</dd>
          </>
        ) : null}
        <dt className="font-semibold">Status</dt>
        <dd className="capitalize">{task.status}</dd>
      </dl>

      {task.requester ? (
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-full bg-brand-soft font-bold text-brand" aria-hidden="true">
            {task.requester.first_name.charAt(0)}
          </div>
          <div className="flex flex-col">
            <span className="font-semibold">{isRequester ? "You" : displayName(task.requester)}</span>
            <span className="text-sm text-muted">Verified neighbor · {task.requester.tasks_done} tasks helped</span>
          </div>
        </div>
      ) : null}

      {/* Helper: offer to help */}
      {!isRequester && task.status === "open" ? (
        myOffer && myOffer.status === "pending" ? (
          <div className="card flex flex-col gap-3">
            <p>You offered to help for <b>{payLabel(myOffer.amount)}</b>. We&apos;ll show their contact details here if they pick you.</p>
            <form action={withdrawOffer}>
              <input type="hidden" name="task_id" value={task.id} />
              <button className="btn-ghost" type="submit">Withdraw my offer</button>
            </form>
          </div>
        ) : myOffer ? (
          <p className="text-muted">Your offer on this task is {myOffer.status}.</p>
        ) : (
          <form action={makeOffer} className="card flex flex-col gap-4">
            <input type="hidden" name="task_id" value={task.id} />
            <PillGroup
              name="amount"
              legend={`Amount (they suggested ${payLabel(task.offer_amount)}; $50 max)`}
              defaultValue={String(task.offer_amount)}
              options={Array.from(new Set([task.offer_amount, ...OFFER_PRESETS]))
                .sort((a, b) => a - b)
                .map((a) => ({ value: String(a), label: payLabel(a) }))}
            />
            <div className="flex flex-col gap-1">
              <label htmlFor="note" className="label">Note (optional)</label>
              <input id="note" name="note" maxLength={300} placeholder="e.g. I can do it after 3 PM" className="field" />
            </div>
            <button className="btn" type="submit">I can help</button>
          </form>
        )
      ) : null}

      {/* Requester: review offers */}
      {isRequester && task.status === "open" ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Offers</h2>
          {offers?.length ? (
            offers.map((o) => (
              <div key={o.id} className="card flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{o.helper ? displayName(o.helper) : "Neighbor"}</span>
                  <PayChip amount={o.amount} />
                </div>
                <span className="text-sm text-muted">
                  {o.helper?.neighborhood || "Verified neighbor"} · {o.helper?.tasks_done ?? 0} tasks helped
                </span>
                {o.note ? <p className="text-sm">“{o.note}”</p> : null}
                <form action={acceptOffer}>
                  <input type="hidden" name="task_id" value={task.id} />
                  <input type="hidden" name="offer_id" value={o.id} />
                  <button className="btn w-full" type="submit">Choose this helper</button>
                </form>
              </div>
            ))
          ) : (
            <p className="text-muted">No offers yet. We&apos;ll list them here as neighbors respond.</p>
          )}
          <form action={cancelTask}>
            <input type="hidden" name="task_id" value={task.id} />
            <button className="text-sm text-muted underline" type="submit">Cancel this task</button>
          </form>
        </section>
      ) : null}

      {/* Matched: contact, chat, complete, thanks */}
      {isParty && matched ? (
        <section className="flex flex-col gap-4">
          <div className="card flex flex-col gap-1 bg-brand-soft">
            <h2 className="font-semibold">
              {isRequester ? "Your helper" : "Who you're helping"}: {contact?.first_name ?? (other ? displayName(other) : "")}
            </h2>
            {contact?.street_address ? <span>{contact.street_address}</span> : null}
            {contact?.phone ? <span>{contact.phone}</span> : null}
            <span className="text-sm text-muted">
              Agreed amount: {payLabel(task.agreed_amount)}. Settle it between you, by cash, Venmo, or Zelle.
            </span>
          </div>

          <div id="chat" className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Messages</h2>
            {messages?.length ? (
              <ul className="flex flex-col gap-2">
                {messages.map((m) => (
                  <li
                    key={m.id}
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.sender_id === user.id ? "self-end bg-brand text-white" : "self-start border border-line bg-white"}`}
                  >
                    {m.body}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No messages yet. Say hello and confirm the details.</p>
            )}
            <form action={sendMessage} className="flex gap-2">
              <input type="hidden" name="task_id" value={task.id} />
              <label htmlFor="body" className="sr-only">Message</label>
              <input id="body" name="body" required maxLength={1000} className="field" placeholder="Write a message" />
              <button className="btn" type="submit">Send</button>
            </form>
          </div>

          {task.status === "matched" ? (
            <form action={completeTask}>
              <input type="hidden" name="task_id" value={task.id} />
              <button className="btn w-full" type="submit">Mark as done</button>
            </form>
          ) : !iThanked && other ? (
            <form action={sendThanks} className="card flex flex-col gap-2">
              <input type="hidden" name="task_id" value={task.id} />
              <input type="hidden" name="to_id" value={other.id} />
              <label htmlFor="thanks" className="label">Leave a thank-you note for {other.first_name}</label>
              <input id="thanks" name="note" required maxLength={300} className="field" />
              <button className="btn" type="submit">Send thanks</button>
            </form>
          ) : null}
        </section>
      ) : null}

      {thanks?.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Thank-you notes</h2>
          {thanks.map((t) => <p key={t.id} className="card text-sm">“{t.note}”</p>)}
        </section>
      ) : null}

      {!isRequester || matched ? (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted underline">Report a problem</summary>
          <form action={fileReport} className="card mt-2 flex flex-col gap-2">
            <input type="hidden" name="task_id" value={task.id} />
            <input type="hidden" name="reported_user_id" value={isRequester ? (task.helper_id ?? "") : task.requester_id} />
            <label htmlFor="reason" className="label">What happened?</label>
            <textarea id="reason" name="reason" required minLength={3} rows={3} maxLength={1000} className="field" />
            <button className="btn-ghost" type="submit">Send report</button>
          </form>
        </details>
      ) : null}
    </div>
  );
}
