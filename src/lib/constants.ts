export const CITIES = ["Sugar Land", "Richmond"] as const;
export type City = (typeof CITIES)[number];

export const TASK_TYPES = [
  { value: "errand", label: "Errand" },
  { value: "tool", label: "Tools" },
  { value: "check_in", label: "Check-in" },
] as const;
export type TaskType = (typeof TASK_TYPES)[number]["value"];

export const OFFER_PRESETS = [0, 10, 20, 35, 50];
export const MAX_OFFER = 50;

export function typeLabel(t: string) {
  return TASK_TYPES.find((x) => x.value === t)?.label ?? t;
}

export function payLabel(amount: number | null | undefined) {
  if (!amount) return "Free";
  return `$${amount}`;
}

export function clampOffer(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_OFFER);
}

export function isCity(v: unknown): v is City {
  return typeof v === "string" && (CITIES as readonly string[]).includes(v);
}

export function isTaskType(v: unknown): v is TaskType {
  return typeof v === "string" && TASK_TYPES.some((t) => t.value === v);
}
