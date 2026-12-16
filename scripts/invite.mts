/** Prints a one-time sign in link for a member. Usage: DATABASE_URL=... APP_URL=... pnpm invite you@example.com */
import { createHash, randomBytes } from "node:crypto";
import postgres from "postgres";

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error("Pass an email");
const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
const rows = await sql`update members set invite_token_hash = ${hash}, invite_expires_at = now() + interval '7 days' where email = ${email} returning id`;
if (!rows.length) throw new Error("No member with that email");
console.log(`${process.env.APP_URL ?? "http://localhost:3000"}/welcome/${token}`);
await sql.end();
