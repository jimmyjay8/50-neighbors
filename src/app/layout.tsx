import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { enterDemo } from "@/app/actions";
import { isDemo } from "@/lib/demo/mode";
import { getSession } from "@/lib/session";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "50 Neighbors",
  description: "Neighbors helping neighbors in Sugar Land and Richmond, TX.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { profile } = await getSession();
  const verified = profile?.status === "verified";
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} antialiased`}>
      <body className="min-h-dvh font-sans">
        {isDemo() ? (
          <div className="bg-ink px-4 py-2 text-sm text-white">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
              <span>
                <b>Demo</b> with made-up neighbors. Your changes are seen only by you and clear after a few hours.
                {profile ? ` Viewing as ${profile.is_admin ? "the admin" : `${profile.first_name}, a neighbor`}.` : ""}
              </span>
              {profile ? (
                <form action={enterDemo}>
                  <input type="hidden" name="role" value={profile.is_admin ? "neighbor" : "admin"} />
                  <button type="submit" className="rounded-md bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">
                    {profile.is_admin ? "Switch to neighbor view" : "Switch to admin view"}
                  </button>
                </form>
              ) : null}
            </div>
          </div>
        ) : null}
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 text-ink no-underline">
              <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                <rect width="28" height="28" rx="8" fill="#2F6B4F" />
                <path d="M7 15l7-6 7 6M10 13v7h8v-7" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="font-display text-xl font-bold">50 Neighbors</span>
            </Link>
            {verified ? (
              <nav aria-label="Main" className="flex flex-wrap items-center gap-1 text-sm font-medium">
                <Link className="rounded-lg px-3 py-2 hover:bg-ground" href="/">Tasks</Link>
                <Link className="rounded-lg px-3 py-2 hover:bg-ground" href="/tasks/new">Ask for help</Link>
                <Link className="rounded-lg px-3 py-2 hover:bg-ground" href="/me">My tasks</Link>
                <Link className="rounded-lg px-3 py-2 hover:bg-ground" href="/profile">Profile</Link>
                {profile?.is_admin ? (
                  <Link className="rounded-lg px-3 py-2 hover:bg-ground" href="/admin">Admin</Link>
                ) : null}
              </nav>
            ) : (
              <span className="text-sm text-muted">Pilot · Sugar Land &amp; Richmond</span>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 pb-10 pt-4 text-sm text-muted">
          50 Neighbors connects neighbors; it does not handle payments. Any amount shown is a suggestion settled between neighbors.{" "}
          <Link href="/guidelines" className="underline">Neighbor guidelines</Link>
        </footer>
      </body>
    </html>
  );
}
