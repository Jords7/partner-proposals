/**
 * First run data: the two members, settings, a starting rate card and library.
 * Safe to run twice: it skips anything already there.
 * Usage: DATABASE_URL=... SEED_STUDIO_EMAIL=... SEED_PARTNER_EMAIL=... pnpm db:seed
 */
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
const studio = process.env.SEED_STUDIO_EMAIL?.toLowerCase();
const partner = process.env.SEED_PARTNER_EMAIL?.toLowerCase();
if (!studio || !partner) throw new Error("Set SEED_STUDIO_EMAIL and SEED_PARTNER_EMAIL");

await sql`insert into members (email, name, role) values (${studio}, 'Jordan', 'studio') on conflict (email) do nothing`;
await sql`insert into members (email, name, role) values (${partner}, 'Weston', 'partner') on conflict (email) do nothing`;
await sql`insert into settings (id, co_brand_name) values (1, 'Jords+Co') on conflict (id) do nothing`;

const [{ n }] = await sql`select count(*)::int as n from services`;
if (n === 0) {
  // Page prices from the studio's page scoring (GBP), converted at 1.34 and rounded to $10.
  // Marked not agreed until both of you check them.
  const page = (name: string, gbp: number, desc: string, sort: number) => ({
    group: "Website", name, description: desc, delivered_by: "Jordan", owner_role: "studio", unit: "per_page",
    base_price_usd: Math.round((gbp * 1.34) / 10) * 10, fee_applies: true, price_agreed: false, active: true, sort,
  });
  const todo = (group: string, name: string, by: string, role: "studio" | "partner", fee: boolean, sort: number) => ({
    group, name, description: "", delivered_by: by, owner_role: role, unit: "fixed", base_price_usd: 0,
    fee_applies: fee, price_agreed: false, active: false, sort,
  });
  const rows = [
    page("Complex page", 3840, "Intricate layouts and content driven sections such as sliders, tabs and animation. Usually the homepage.", 1),
    page("Advanced page", 2880, "Rich layouts with moving content and animation. A service or feature page.", 2),
    page("Regular page", 1920, "Standard layout with some interaction. An about page.", 3),
    page("Basic page", 960, "A simple page with little content. Contact or legal.", 4),
    todo("Brand", "Brand identity", "Jordan", "studio", true, 1),
    todo("Decks", "Pitch deck design", "Jordan", "studio", true, 1),
    todo("Add ons", "Content strategy and copywriting", "Ben", "partner", false, 1),
    todo("Add ons", "Development in Framer", "Drew", "partner", false, 2),
    todo("Add ons", "Custom development", "Drew", "partner", false, 3),
    todo("Add ons", "3D design", "To confirm", "partner", false, 4),
    todo("Add ons", "Illustration", "To confirm", "partner", false, 5),
    todo("Add ons", "Audio and sound design", "Ben", "partner", false, 6),
  ];
  await sql`insert into services ${sql(rows)}`;
}

const [{ c }] = await sql`select count(*)::int as c from case_studies`;
if (c === 0) {
  const rows = [
    { title: "MariaDB", client: "MariaDB", credit: "Joint", sort: 1 },
    { title: "AlterG", client: "AlterG", credit: "To confirm", sort: 2 },
    { title: "Deep Waters", client: "Deep Waters", credit: "To confirm", sort: 3 },
  ].map((r) => ({ ...r, summary: "", visibility: "proposal_only", ready: false }));
  await sql`insert into case_studies ${sql(rows)}`;
}

console.log("seeded");
await sql.end();
