import Link from "next/link";
import { payLabel, typeLabel } from "@/lib/constants";

const typeChip: Record<string, string> = {
  errand: "bg-brand-soft text-brand-dark",
  tool: "bg-[#e3ecf7] text-[#1d3f6e]",
  check_in: "bg-[#f1e7f4] text-[#5a2d6b]",
};

export function TypeChip({ type }: { type: string }) {
  return (
    <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${typeChip[type] ?? "bg-ground"}`}>
      {typeLabel(type)}
    </span>
  );
}

export function PayChip({ amount }: { amount: number | null }) {
  const free = !amount;
  return (
    <span
      className={`rounded-lg px-2.5 py-1 text-sm font-bold ${free ? "bg-brand-soft text-brand" : "bg-pay-soft text-pay"}`}
    >
      {payLabel(amount)}
    </span>
  );
}

export type TaskRow = {
  id: string;
  type: string;
  title: string;
  city: string;
  neighborhood: string;
  when_text: string;
  offer_amount: number;
  status: string;
};

export function TaskCard({ task, note }: { task: TaskRow; note?: string }) {
  return (
    <Link href={`/tasks/${task.id}`} className="card flex flex-col gap-2 no-underline hover:border-line-strong">
      <div className="flex items-center justify-between">
        <TypeChip type={task.type} />
        <PayChip amount={task.offer_amount} />
      </div>
      <span className="text-base font-semibold leading-snug text-ink">{task.title}</span>
      <span className="text-sm text-muted">
        {task.city}
        {task.neighborhood ? ` · ${task.neighborhood}` : ""}
        {task.when_text ? ` · ${task.when_text}` : ""}
      </span>
      {note ? <span className="text-sm font-medium text-brand-dark">{note}</span> : null}
    </Link>
  );
}

export function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error)
    return (
      <p role="alert" className="rounded-xl border border-[#e8b4a0] bg-[#fdf0ea] px-4 py-3 text-sm text-[#7a2e12]">
        {error}
      </p>
    );
  if (ok)
    return <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-dark">{ok}</p>;
  return null;
}

export function PillGroup({
  name,
  options,
  defaultValue,
  legend,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
  legend: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="label mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value}>
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={o.value === defaultValue}
              className="pill-radio"
            />
            <span className="pill">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
