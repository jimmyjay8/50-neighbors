/* eslint-disable @typescript-eslint/no-explicit-any */
// A tiny in-memory stand-in for the Supabase client, used only in demo mode.
// It supports just the query shapes this app uses. Data lives in server memory
// and resets when the server restarts.

import { DEMO_ADMIN_ID, DEMO_NEIGHBOR_ID, seed } from "./seed";

type Row = Record<string, any>;
type DB = Record<string, Row[]>;

const g = globalThis as unknown as { __demoDb?: DB; __demoSeededAt?: number };
const RESET_MS = 6 * 3600_000;

function db(): DB {
  if (!g.__demoDb || !g.__demoSeededAt || Date.now() - g.__demoSeededAt > RESET_MS) {
    g.__demoDb = seed();
    g.__demoSeededAt = Date.now();
  }
  return g.__demoDb;
}

export const DEMO_COOKIE = "demo_as";
export type DemoRole = "neighbor" | "admin" | "out";

// How embedded selects like `requester:profiles!tasks_requester_id_fkey(...)` resolve.
// [local column, target table, target column, many?]
const RELATIONS: Record<string, [string, string, string, boolean]> = {
  tasks_requester_id_fkey: ["requester_id", "profiles", "id", false],
  tasks_helper_id_fkey: ["helper_id", "profiles", "id", false],
  offers_helper_id_fkey: ["helper_id", "profiles", "id", false],
  thanks_from_id_fkey: ["from_id", "profiles", "id", false],
  reports_reporter_id_fkey: ["reporter_id", "profiles", "id", false],
  reports_reported_user_id_fkey: ["reported_user_id", "profiles", "id", false],
  "offers>tasks": ["task_id", "tasks", "id", false],
  "profiles>profile_private": ["id", "profile_private", "id", false],
};

function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function project(table: string, row: Row, cols: string): Row {
  const fields = splitTop(cols.replace(/\s+/g, " "));
  if (fields.length === 1 && fields[0] === "*") return { ...row };
  const out: Row = {};
  for (const f of fields) {
    if (f === "*") Object.assign(out, row);
    const m = f.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\(([\s\S]*)\)$/);
    if (!m) {
      out[f] = row[f];
      continue;
    }
    const [, alias, target, fk, inner] = m;
    const rel = RELATIONS[fk ?? `${table}>${target}`];
    if (!rel) throw new Error(`demo: unknown relation ${f}`);
    const [local, tTable, tCol] = rel;
    const hit = db()[tTable].find((r) => r[tCol] === row[local]);
    out[alias ?? target] = hit ? project(tTable, hit, inner) : null;
  }
  return out;
}

const uuid = () => crypto.randomUUID();

function defaults(table: string, row: Row): Row {
  const now = new Date().toISOString();
  const base: Row = { id: uuid(), created_at: now, ...row };
  if (table === "tasks")
    return { details: "", when_text: "", item_costs_note: "", offer_amount: 0, status: "open", helper_id: null, agreed_amount: null, ...base };
  if (table === "offers") return { note: "", status: "pending", ...base };
  if (table === "reports") return { status: "open", ...base };
  if (table === "profiles") return { last_initial: "", neighborhood: "", status: "verified", is_admin: false, tasks_done: 0, ...base };
  return base;
}

function validate(table: string, row: Row): string | null {
  for (const k of ["offer_amount", "amount", "agreed_amount"]) {
    const v = row[k];
    if (v != null && (v < 0 || v > 50)) return "Amount must be between $0 and $50";
  }
  if (table === "offers" && db().offers.some((o) => o.task_id === row.task_id && o.helper_id === row.helper_id))
    return "duplicate offer";
  if (table === "thanks" && db().thanks.some((t) => t.task_id === row.task_id && t.from_id === row.from_id))
    return "duplicate thanks";
  return null;
}

class Query implements PromiseLike<any> {
  private filters: ((r: Row) => boolean)[] = [];
  private sort: { col: string; asc: boolean } | null = null;
  private max: number | null = null;
  private cols = "*";
  private countOnly = false;
  private op: "select" | "insert" | "update" | "upsert" = "select";
  private payload: Row[] = [];
  private changes: Row = {};
  private wantRows = false;

  constructor(private table: string) {}

  select(cols = "*", opts?: { count?: string; head?: boolean }) {
    this.cols = cols;
    if (opts?.head) this.countOnly = true;
    if (this.op !== "select") this.wantRows = true;
    return this;
  }
  insert(rows: Row | Row[]) {
    this.op = "insert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  upsert(rows: Row | Row[]) {
    this.op = "upsert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  update(changes: Row) {
    this.op = "update";
    this.changes = changes;
    return this;
  }
  eq(col: string, v: unknown) {
    this.filters.push((r) => r[col] === v);
    return this;
  }
  neq(col: string, v: unknown) {
    this.filters.push((r) => r[col] !== v);
    return this;
  }
  in(col: string, vs: unknown[]) {
    this.filters.push((r) => vs.includes(r[col]));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.sort = { col, asc: opts?.ascending ?? true };
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  returns() {
    return this;
  }
  async maybeSingle() {
    const r = await this.run();
    if (r.error) return r;
    return { data: r.data?.[0] ?? null, error: null };
  }
  async single() {
    const r = await this.run();
    if (r.error) return r;
    if (!r.data?.length) return { data: null, error: { message: "No rows" } };
    return { data: r.data[0], error: null };
  }
  then<A, B>(ok?: ((v: any) => A | PromiseLike<A>) | null, bad?: ((e: any) => B | PromiseLike<B>) | null) {
    return this.run().then(ok, bad);
  }

  private async run(): Promise<{ data: any; error: any; count?: number }> {
    const rows = db()[this.table];
    if (!rows) return { data: null, error: { message: `unknown table ${this.table}` } };

    if (this.op === "insert" || this.op === "upsert") {
      const written: Row[] = [];
      for (const p of this.payload) {
        if (this.op === "upsert") {
          const existing = rows.find((r) => r.id === p.id);
          if (existing) {
            Object.assign(existing, p);
            written.push(existing);
            continue;
          }
        }
        const row = defaults(this.table, p);
        const err = validate(this.table, row);
        if (err) return { data: null, error: { message: err } };
        rows.push(row);
        written.push(row);
      }
      return { data: this.wantRows ? written.map((r) => project(this.table, r, this.cols)) : null, error: null };
    }

    let hits = rows.filter((r) => this.filters.every((f) => f(r)));

    if (this.op === "update") {
      const err = validate("", this.changes);
      if (err) return { data: null, error: { message: err } };
      hits.forEach((r) => Object.assign(r, this.changes));
      return { data: null, error: null };
    }

    if (this.countOnly) return { data: null, error: null, count: hits.length };
    if (this.sort) {
      const { col, asc } = this.sort;
      hits = [...hits].sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (asc ? 1 : -1));
    }
    if (this.max != null) hits = hits.slice(0, this.max);
    return { data: hits.map((r) => project(this.table, r, this.cols)), error: null };
  }
}

function rpcResult(data: any, error: any = null) {
  const res = { data, error };
  return Object.assign(Promise.resolve(res), {
    maybeSingle: async () => ({ data: Array.isArray(data) ? (data[0] ?? null) : data, error }),
  });
}

export function createDemoClient(role: DemoRole) {
  const uid = role === "admin" ? DEMO_ADMIN_ID : role === "neighbor" ? DEMO_NEIGHBOR_ID : null;
  const d = db();
  return {
    from: (table: string) => new Query(table),
    auth: {
      getUser: async () => ({ data: { user: uid ? { id: uid, email: "demo@example.com" } : null }, error: null }),
      signInWithOtp: async () => ({ data: {}, error: null }),
      signOut: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({ data: {}, error: null }),
    },
    rpc(fn: string, args: Record<string, string>) {
      if (fn === "accept_offer") {
        const offer = d.offers.find((o) => o.id === args.o && o.status === "pending");
        const task = offer && d.tasks.find((t) => t.id === offer.task_id && t.requester_id === uid && t.status === "open");
        if (!offer || !task) return rpcResult(null, { message: "Offer not found" });
        Object.assign(task, { status: "matched", helper_id: offer.helper_id, agreed_amount: offer.amount, matched_at: new Date().toISOString() });
        d.offers.filter((o) => o.task_id === task.id && o.status === "pending").forEach((o) => (o.status = o.id === offer.id ? "accepted" : "declined"));
        return rpcResult(null);
      }
      if (fn === "complete_task") {
        const task = d.tasks.find((t) => t.id === args.t && t.status === "matched" && (t.requester_id === uid || t.helper_id === uid));
        if (!task) return rpcResult(null, { message: "Task cannot be completed" });
        Object.assign(task, { status: "done", done_at: new Date().toISOString() });
        const helper = d.profiles.find((p) => p.id === task.helper_id);
        if (helper) helper.tasks_done += 1;
        return rpcResult(null);
      }
      if (fn === "get_match_contact") {
        const task = d.tasks.find((t) => t.id === args.t && ["matched", "done"].includes(t.status) && (t.requester_id === uid || t.helper_id === uid));
        if (!task) return rpcResult([]);
        const otherId = task.requester_id === uid ? task.helper_id : task.requester_id;
        const p = d.profiles.find((x) => x.id === otherId);
        const pp = d.profile_private.find((x) => x.id === otherId);
        return rpcResult(p && pp ? [{ first_name: p.first_name, street_address: pp.street_address, phone: pp.phone }] : []);
      }
      return rpcResult(null, { message: `unknown function ${fn}` });
    },
  };
}
