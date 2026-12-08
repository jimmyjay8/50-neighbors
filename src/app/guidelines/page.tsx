export default function GuidelinesPage() {
  return (
    <article className="flex max-w-2xl flex-col gap-4 leading-relaxed">
      <h1 className="font-display text-3xl font-bold">Neighbor guidelines</h1>
      <ul className="flex list-disc flex-col gap-2 pl-5">
        <li>Be kind and be on time. If plans change, message your neighbor right away.</li>
        <li>Tasks are small, everyday favors: errands, borrowing tools, and check-ins. No rides during the pilot.</li>
        <li>Any amount on a task is a suggestion of $50 or less. You settle it yourselves, by cash, Venmo, or Zelle. 50 Neighbors never handles money.</li>
        <li>Item costs, like groceries, are paid back separately with a receipt.</li>
        <li>Keep addresses and phone numbers private. Only share what&apos;s needed for the task.</li>
        <li>Meet at the door when you can, and never feel pressured to go inside.</li>
        <li>If anything feels wrong, use “Report a problem” on the task. For emergencies, call 911.</li>
      </ul>
      <p className="text-sm text-muted">This is a pilot. These guidelines are not legal terms of service.</p>
    </article>
  );
}
