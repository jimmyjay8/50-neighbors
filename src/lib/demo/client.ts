/* eslint-disable @typescript-eslint/no-explicit-any */
// A tiny stand-in for the Supabase client, used only in demo mode.
// It supports just the query shapes this app uses.
//
// Each visitor gets their own copy of the sample data: every change they make
// is recorded as a small operation in a cookie and replayed on top of the seed
// on each request. That works on hosts like Vercel, where requests can land on
// different servers that share no memory.

import { deflateRawSync, inflateRawSync } from "node:zlib";
import { DEMO_ADMIN_ID, DEMO_NEIGHBOR_ID, seed } from "./seed";

type Row = Record<string, any>;
type DB = Record<string, Row[]>;
type Filter = ["eq" | "neq" | "in", string, any];
type Op =
  | { k: "ins"; tb: string; rows: Row[]; up?: boolean }
  | { k: "upd"; tb: string; f: Filter[]; ch: Row }
  | { k: "rpc"; fn: string; a: Record<string, string>; u: string | null };

export const DEMO_COOKIE = "demo_as";
export const DEMO_OPS_COOKIE = "demo_ops";
export type DemoRole = "neighbor" | "admin" | "out";

const MAX_COOKIE = 3800;
const OPS_MAX_AGE = 6 * 3600;

type CookieStore = {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options?: Record<string, unknown>): void;
};

function encodeOps(ops: Op[]): string {
  let list = ops;
  for (;;) {
    const s = deflateRawSync(Buffer.from(JSON.stringify(list))).toString("base64url");
    if (s.length <= MAX_COOKIE || list.length <= 1) return s;
    list = list.slice(1); // drop the oldest change to stay under the cookie limit
  }
}

function decodeOps(v: string | undefined): Op[] {
  if (!v) return [];
  try {
    const ops = JSON.parse(inflateRawSync(Buffer.from(v, "base64url")).toString());
    return Array.isArray(ops) ? ops : [];
  } catch {
    return [];
  }
}

// How embedded selects like `requester:profiles!tasks_requester_id_fkey(...)` resolve.
// [local column, target table, target column]
const RELATIONS: Record<string, [string, string, string]> = {
  tasks_requester_id_fkey: ["requester_id", "profiles", "id"],
  tasks_helper_id_fkey: ["helper_id", "profiles", "id"],
  offers_helper_id_fkey: ["helper_id", "profiles", "id"],
  thanks_from_id_fkey: ["from_id", "profiles", "id"],
  reports_reporter_id_fkey: ["reporter_id", "profiles", "id"],
  reports_reported_user_id_fkey: ["reported_user_id", "profiles", "id"],
  "offers>tasks": ["task_id", "tasks", "id"],
  "profiles>profile_private": ["id", "profile_private", "id"],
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

function matches(r: Row, f: Filter[]) {
  return f.every(([k, col, v]) => (k === "eq" ? r[col] === v : k === "neq" ? r[col] !== v : v.includes(r[col])));
}

function validate(db: DB, table: string, row: Row): string | null {
  for (const k of ["offer_amount", "amount", "agreed_amount"]) {
    const v = row[k];
    if (v != null && (v < 0 || v > 50)) return "Amount must be between $0 and $50";
  }
  if (table === "offers" && db.offers.some((o) => o.task_id === row.task_id && o.helper_id === row.helper_id))
    return "duplicate offer";
  if (table === "thanks" && db.thanks.some((t) => t.task_id === row.task_id && t.from_id === row.from_id))
    return "duplicate thanks";
  return null;
}

function defaults(table: string, row: Row): Row {
  const base: Row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row };
  if (table === "tasks")
    return { details: "", when_text: "", item_costs_note: "", offer_amount: 0, status: "open", helper_id: null, agreed_amount: null, ...base };
  if (table === "offers") return { note: "", status: "pending", ...base };
  if (table === "reports") return { status: "open", ...base };
  return base;
}

/** Applies one change to the data. Returns an error message, or null. */
function apply(db: DB, op: Op): { error: string | null; rows?: Row[] } {
  if (op.k === "ins") {
    const rows = db[op.tb];
    const written: Row[] = [];
    for (const r of op.rows) {
      const existing = op.up ? rows.find((x) => x.id === r.id) : undefined;
      if (existing) {
        Object.assign(existing, r);
        written.push(existing);
        continue;
      }
      const err = validate(db, op.tb, r);
      if (err) return { error: err };
      rows.push({ ...r });
      written.push(rows[rows.length - 1]);
    }
    return { error: null, rows: written };
  }
  if (op.k === "upd") {
    const err = validate(db, "", op.ch);
    if (err) return { error: err };
    db[op.tb].filter((r) => matches(r, op.f)).forEach((r) => Object.assign(r, op.ch));
    return { error: null };
  }
  const uid = op.u;
  const now = new Date().toISOString();
  if (op.fn === "accept_offer") {
    const offer = db.offers.find((o) => o.id === op.a.o && o.status === "pending");
    const task = offer && db.tasks.find((t) => t.id === offer.task_id && t.requester_id === uid && t.status === "open");
    if (!offer || !task) return { error: "Offer not found" };
    Object.assign(task, { status: "matched", helper_id: offer.helper_id, agreed_amount: offer.amount, matched_at: now });
    db.offers
      .filter((o) => o.task_id === task.id && o.status === "pending")
      .forEach((o) => (o.status = o.id === offer.id ? "accepted" : "declined"));
    return { error: null };
  }
  if (op.fn === "complete_task") {
    const task = db.tasks.find((t) => t.id === op.a.t && t.status === "matched" && (t.requester_id === uid || t.helper_id === uid));
    if (!task) return { error: "Task cannot be completed" };
    Object.assign(task, { status: "done", done_at: now });
    const helper = db.profiles.find((p) => p.id === task.helper_id);
    if (helper) helper.tasks_done += 1;
    return { error: null };
  }
  return { error: `unknown function ${op.fn}` };
}

class Store {
  db: DB;
  ops: Op[];
  constructor(private cookies: CookieStore) {
    this.db = seed();
    this.ops = [];
    for (const op of decodeOps(cookies.get(DEMO_OPS_COOKIE)?.value)) {
      if (!apply(this.db, op).error) this.ops.push(op);
    }
  }
  commit(op: Op) {
    const res = apply(this.db, op);
    if (res.error) return res;
    this.ops.push(op);
    try {
      this.cookies.set(DEMO_OPS_COOKIE, encodeOps(this.ops), {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        maxAge: OPS_MAX_AGE,
      });
    } catch {
      // Cookies can't be written while rendering a page; only server actions change data.
    }
    return res;
  }
}

function project(db: DB, table: string, row: Row, cols: string): Row {
  const fields = splitTop(cols.replace(/\s+/g, " "));
  const out: Row = {};
  for (const f of fields) {
    if (f === "*") {
      Object.assign(out, row);
      continue;
    }
    const m = f.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\(([\s\S]*)\)$/);
    if (!m) {
      out[f] = row[f];
      continue;
    }
    const [, alias, target, fk, inner] = m;
    const rel = RELATIONS[fk ?? `${table}>${target}`];
    if (!rel) throw new Error(`demo: unknown relation ${f}`);
    const [local, tTable, tCol] = rel;
    const hit = db[tTable].find((r) => r[tCol] === row[local]);
    out[alias ?? target] = hit ? project(db, tTable, hit, inner) : null;
  }
  return out;
}

class Query implements PromiseLike<any> {
  private filters: Filter[] = [];
  private sort: { col: string; asc: boolean } | null = null;
  private max: number | null = null;
  private cols = "*";
  private countOnly = false;
  private op: "select" | "insert" | "update" | "upsert" = "select";
  private payload: Row[] = [];
  private changes: Row = {};
  private wantRows = false;

  constructor(
    private store: Store,
    private table: string,
  ) {}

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
    this.filters.push(["eq", col, v]);
    return this;
  }
  neq(col: string, v: unknown) {
    this.filters.push(["neq", col, v]);
    return this;
  }
  in(col: string, vs: unknown[]) {
    this.filters.push(["in", col, vs]);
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
    const db = this.store.db;
    if (!db[this.table]) return { data: null, error: { message: `unknown table ${this.table}` } };

    if (this.op === "insert" || this.op === "upsert") {
      const up = this.op === "upsert";
      const rows = this.payload.map((p) =>
        up && db[this.table].some((r) => r.id === p.id) ? p : defaults(this.table, p),
      );
      const res = this.store.commit({ k: "ins", tb: this.table, rows, up });
      if (res.error) return { data: null, error: { message: res.error } };
      return { data: this.wantRows ? res.rows!.map((r) => project(db, this.table, r, this.cols)) : null, error: null };
    }

    if (this.op === "update") {
      const res = this.store.commit({ k: "upd", tb: this.table, f: this.filters, ch: this.changes });
      return { data: null, error: res.error ? { message: res.error } : null };
    }

    let hits = db[this.table].filter((r) => matches(r, this.filters));
    if (this.countOnly) return { data: null, error: null, count: hits.length };
    if (this.sort) {
      const { col, asc } = this.sort;
      hits = [...hits].sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (asc ? 1 : -1));
    }
    if (this.max != null) hits = hits.slice(0, this.max);
    return { data: hits.map((r) => project(db, this.table, r, this.cols)), error: null };
  }
}

function rpcResult(data: any, error: any = null) {
  const res = { data, error };
  return Object.assign(Promise.resolve(res), {
    maybeSingle: async () => ({ data: Array.isArray(data) ? (data[0] ?? null) : data, error }),
  });
}

export function createDemoClient(role: DemoRole, cookies: CookieStore) {
  const uid = role === "admin" ? DEMO_ADMIN_ID : role === "neighbor" ? DEMO_NEIGHBOR_ID : null;
  const store = new Store(cookies);
  return {
    from: (table: string) => new Query(store, table),
    auth: {
      getUser: async () => ({ data: { user: uid ? { id: uid, email: "demo@example.com" } : null }, error: null }),
      signInWithOtp: async () => ({ data: {}, error: null }),
      signOut: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({ data: {}, error: null }),
    },
    rpc(fn: string, args: Record<string, string>) {
      if (fn === "get_match_contact") {
        const d = store.db;
        const task = d.tasks.find(
          (t) => t.id === args.t && ["matched", "done"].includes(t.status) && (t.requester_id === uid || t.helper_id === uid),
        );
        if (!task) return rpcResult([]);
        const otherId = task.requester_id === uid ? task.helper_id : task.requester_id;
        const p = d.profiles.find((x) => x.id === otherId);
        const pp = d.profile_private.find((x) => x.id === otherId);
        return rpcResult(p && pp ? [{ first_name: p.first_name, street_address: pp.street_address, phone: pp.phone }] : []);
      }
      const res = store.commit({ k: "rpc", fn, a: args, u: uid });
      return rpcResult(null, res.error ? { message: res.error } : null);
    },
  };
}
