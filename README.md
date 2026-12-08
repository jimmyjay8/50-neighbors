# 50 Neighbors

A web app where verified neighbors in **Sugar Land, TX** and **Richmond, TX** post small tasks (errands, tool loans, check-ins) and nearby neighbors offer to help. A requester can suggest an amount from $0 to $50. It's only a suggestion: neighbors settle it themselves, and the app never handles money.

Built with Next.js (App Router), Tailwind CSS, and Supabase (Postgres, sign-in by email link, row-level security).

## What's in the first version

- **Sign in by email link** (no passwords), then a short profile: name, city, neighborhood, and a private street address.
- **Admin approval:** new members wait on a "pending" screen until an admin verifies their address.
- **Task feed** filtered by city and kind of help.
- **Ask for help:** type, description, time, suggested amount (Free to $50, enforced in the database), and optional item costs.
- **Offers:** helpers offer, can suggest their own amount, and can withdraw. The requester picks one helper.
- **After a match:** both neighbors see each other's address and phone, chat on the task, mark it done, and leave a thank-you note.
- **Reports:** anyone can report a task or person. Admins can resolve reports, pause members, and remove tasks.
- **Privacy:** addresses and phones live in a separate table that only the owner and admins can read. A matched neighbor gets them only through a database function that checks the match.

## Demo mode (no setup)

If the Supabase settings are missing, the app runs as a **demo** with made-up neighbors and tasks. Visitors land straight in the task feed as "Alex," can post tasks, make and accept offers, chat, and switch to the admin view from the banner. Each visitor gets their own copy of the sample data: their changes are kept in a browser cookie (so it works across Vercel's servers) and clear after six hours.

To put the demo online, import this repo at [vercel.com/new](https://vercel.com/new) and deploy with no environment variables. Once Supabase is set up, add its variables (below) and the same site becomes the real app. To force the demo while Supabase is configured, set `NEXT_PUBLIC_DEMO_MODE=true`.

## Set up (about 15 minutes)

1. Create a free project at [supabase.com](https://supabase.com).
2. In the Supabase dashboard, open **SQL Editor**, paste all of `supabase/migrations/0001_init.sql`, and run it.
3. In **Authentication → URL Configuration**, set the Site URL to your site's address (for local testing, `http://localhost:3000`) and add `<your site>/auth/callback` as a redirect URL.
4. Copy `.env.example` to `.env.local` and fill in the values from **Project Settings → API**.
5. Install and run:
   ```bash
   npm install
   npm run dev
   ```
6. Open the site, sign in with your email, and fill in your profile.
7. Make yourself the admin. In the SQL Editor, run (using your email):
   ```sql
   update public.profiles set is_admin = true, status = 'verified'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
   Then refresh the site. You'll see an **Admin** link for approving sign-ups and reviewing reports.

## Deploy

The easiest host is [Vercel](https://vercel.com): import this repo, add the three environment variables from `.env.example` (with `NEXT_PUBLIC_SITE_URL` set to your live address), and deploy. Then update the Site URL and redirect URL in Supabase to match.

## Not in this version

Rides, in-app payments, sponsor placements, and the family check-in plan are left out on purpose for the pilot. Supabase's built-in email sender is rate-limited, so connect your own email service (Supabase → Authentication → SMTP) before inviting many people.
