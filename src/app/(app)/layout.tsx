import Link from "next/link";
import { requireMember } from "@/lib/auth/session";
import { getSettings } from "@/lib/data";
import { signOut } from "@/app/actions";

const NAV = [
  { href: "/", label: "Leads" },
  { href: "/rate-card", label: "Rate card" },
  { href: "/library", label: "Case studies" },
  { href: "/settings", label: "Settings" },
];

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const me = await requireMember();
  const s = await getSettings();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-6 py-3">
          <Link href="/" className="text-sm font-semibold">
            {s.partnerName} <span className="font-normal text-muted">proposals</span>
          </Link>
          <nav className="flex gap-1 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-md px-2.5 py-1.5 text-muted hover:bg-panel hover:text-ink">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-muted">{me.name}</span>
            <form action={signOut}>
              <button className="btn-ghost btn-sm">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
    </div>
  );
}
