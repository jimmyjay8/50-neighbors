// Sample data for demo mode. Names and tasks are made up.

export const DEMO_NEIGHBOR_ID = "d0000000-0000-4000-8000-000000000001";
export const DEMO_ADMIN_ID = "d0000000-0000-4000-8000-000000000002";

const P = (n: number) => `d0000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const T = (n: number) => `d1000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;

function hoursAgo(h: number) {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

type Row = Record<string, unknown>;

export function seed(): Record<string, Row[]> {
  const profiles: Row[] = [
    { id: DEMO_NEIGHBOR_ID, first_name: "Alex", last_initial: "R", city: "Sugar Land", neighborhood: "First Colony", status: "verified", is_admin: false, tasks_done: 12, created_at: hoursAgo(900) },
    { id: DEMO_ADMIN_ID, first_name: "Pilot", last_initial: "A", city: "Richmond", neighborhood: "Pecan Grove", status: "verified", is_admin: true, tasks_done: 3, created_at: hoursAgo(1000) },
    { id: P(3), first_name: "Margaret", last_initial: "R", city: "Sugar Land", neighborhood: "First Colony", status: "verified", is_admin: false, tasks_done: 6, created_at: hoursAgo(800) },
    { id: P(4), first_name: "Luis", last_initial: "M", city: "Richmond", neighborhood: "Pecan Grove", status: "verified", is_admin: false, tasks_done: 3, created_at: hoursAgo(700) },
    { id: P(5), first_name: "Priya", last_initial: "S", city: "Sugar Land", neighborhood: "Telfair", status: "verified", is_admin: false, tasks_done: 9, created_at: hoursAgo(650) },
    { id: P(6), first_name: "Dorothy", last_initial: "K", city: "Richmond", neighborhood: "Harvest Green", status: "verified", is_admin: false, tasks_done: 2, created_at: hoursAgo(600) },
    { id: P(7), first_name: "Kevin", last_initial: "T", city: "Sugar Land", neighborhood: "Riverstone", status: "verified", is_admin: false, tasks_done: 4, created_at: hoursAgo(500) },
    { id: P(8), first_name: "Sam", last_initial: "W", city: "Richmond", neighborhood: "Long Meadow Farms", status: "pending", is_admin: false, tasks_done: 0, created_at: hoursAgo(20) },
    { id: P(9), first_name: "Rosa", last_initial: "G", city: "Sugar Land", neighborhood: "Greatwood", status: "pending", is_admin: false, tasks_done: 0, created_at: hoursAgo(5) },
  ];

  const profile_private: Row[] = profiles.map((p, i) => ({
    id: p.id,
    street_address: `${100 + i * 17} Sample Street, ${p.city}, TX`,
    phone: `(281) 555-01${String(10 + i)}`,
  }));

  const base = { details: "", item_costs_note: "", helper_id: null, agreed_amount: null, matched_at: null, done_at: null };
  const tasks: Row[] = [
    { ...base, id: T(1), requester_id: P(3), type: "errand", title: "Pick up a prescription at the CVS on Hwy 6", details: "It's ready under my name. I can call ahead so you only need to sign.", city: "Sugar Land", neighborhood: "First Colony", when_text: "Today, 2 to 5 PM", offer_amount: 15, status: "open", created_at: hoursAgo(1) },
    { ...base, id: T(2), requester_id: P(4), type: "tool", title: "Borrow an 8-ft ladder to clean gutters", details: "Need it Saturday morning, back by Sunday evening.", city: "Richmond", neighborhood: "Pecan Grove", when_text: "Saturday morning", offer_amount: 0, status: "open", created_at: hoursAgo(3) },
    { ...base, id: T(3), requester_id: P(5), type: "check_in", title: "Weekly visit with my mom (82) while I travel", details: "A friendly 30-minute visit or call on Tuesdays for the next month. She loves talking about gardening.", city: "Sugar Land", neighborhood: "Telfair", when_text: "Tuesdays, afternoons", offer_amount: 20, status: "open", created_at: hoursAgo(6) },
    { ...base, id: T(4), requester_id: P(7), type: "tool", title: "Need a pressure washer for the driveway", details: "Just for a few hours. Happy to fill the gas tank.", city: "Sugar Land", neighborhood: "Riverstone", when_text: "This weekend", offer_amount: 10, status: "open", created_at: hoursAgo(9) },
    { ...base, id: T(5), requester_id: P(6), type: "errand", title: "Grocery pickup from H-E-B, list is ready", details: "About 15 items. I'll pay you back for the groceries with the receipt.", city: "Richmond", neighborhood: "Harvest Green", when_text: "Tomorrow, 10 AM to noon", offer_amount: 25, item_costs_note: "Groceries, about $60, paid back with receipt", status: "matched", helper_id: DEMO_NEIGHBOR_ID, agreed_amount: 25, matched_at: hoursAgo(2), created_at: hoursAgo(12) },
    { ...base, id: T(6), requester_id: DEMO_NEIGHBOR_ID, type: "tool", title: "Borrow a folding table for a birthday party", details: "One 6-ft table, Saturday afternoon. I'll bring it back Sunday.", city: "Sugar Land", neighborhood: "First Colony", when_text: "Saturday, 1 PM", offer_amount: 10, status: "open", created_at: hoursAgo(4) },
    { ...base, id: T(7), requester_id: P(5), type: "errand", title: "Drop off a package at the post office", details: "", city: "Sugar Land", neighborhood: "Telfair", when_text: "Last Friday", offer_amount: 10, status: "done", helper_id: DEMO_NEIGHBOR_ID, agreed_amount: 10, matched_at: hoursAgo(150), done_at: hoursAgo(140), created_at: hoursAgo(160) },
  ];

  const offers: Row[] = [
    { id: "d2000000-0000-4000-8000-000000000001", task_id: T(6), helper_id: P(4), amount: 0, note: "I have two tables, happy to lend one free.", status: "pending", created_at: hoursAgo(3) },
    { id: "d2000000-0000-4000-8000-000000000002", task_id: T(6), helper_id: P(7), amount: 10, note: "Can drop it off Saturday morning.", status: "pending", created_at: hoursAgo(2) },
    { id: "d2000000-0000-4000-8000-000000000003", task_id: T(5), helper_id: DEMO_NEIGHBOR_ID, amount: 25, note: "", status: "accepted", created_at: hoursAgo(5) },
  ];

  const messages: Row[] = [
    { id: "d3000000-0000-4000-8000-000000000001", task_id: T(5), sender_id: P(6), body: "Thank you so much! The list is on my fridge, I'll text you a photo.", created_at: hoursAgo(1.8) },
    { id: "d3000000-0000-4000-8000-000000000002", task_id: T(5), sender_id: DEMO_NEIGHBOR_ID, body: "Sounds good. I'll be there around 10:30.", created_at: hoursAgo(1.5) },
  ];

  const thanks: Row[] = [
    { id: "d4000000-0000-4000-8000-000000000001", task_id: T(7), from_id: P(5), to_id: DEMO_NEIGHBOR_ID, note: "Saved me a trip in the rain. Thank you!", created_at: hoursAgo(139) },
  ];

  const reports: Row[] = [
    { id: "d5000000-0000-4000-8000-000000000001", reporter_id: P(3), task_id: T(4), reported_user_id: P(7), reason: "Sample report: the pickup time changed twice without a message.", status: "open", created_at: hoursAgo(7) },
  ];

  return { profiles, profile_private, tasks, offers, messages, thanks, reports };
}
