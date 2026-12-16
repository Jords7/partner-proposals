import "server-only";
import { ne } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Member } from "@/lib/db/schema";

type Event = {
  kind: string;
  label: string; // short, no message bodies or emails
  actor: Member | null;
  leadId?: string | null;
  proposalId?: string | null;
  path?: string; // app path to link to
  tagOther?: boolean; // tag the other person, e.g. for a question or a review request
};

function appUrl(path = "/") {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return new URL(path, base).toString();
}

/** Records the event, then posts it to the shared Slack channel if a webhook is set. Never throws. */
export async function notify(e: Event) {
  let slackSent = false;
  const hook = process.env.SLACK_WEBHOOK_URL;
  if (hook) {
    try {
      let tag = "";
      if (e.tagOther && e.actor) {
        const others = await db.select().from(schema.members).where(ne(schema.members.id, e.actor.id));
        tag = others
          .map((o) => (o.slackUserId ? `<@${o.slackUserId}>` : o.name))
          .join(" ");
        if (tag) tag += " ";
      }
      const who = e.actor ? e.actor.name : "A client";
      const text = `${tag}${who} ${e.label}. <${appUrl(e.path)}|Open>`;
      const res = await fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      slackSent = res.ok;
      if (!res.ok) console.error("slack_notify_failed", { kind: e.kind, status: res.status });
    } catch {
      console.error("slack_notify_error", { kind: e.kind });
    }
  }
  try {
    await db.insert(schema.activity).values({
      kind: e.kind,
      label: e.label,
      leadId: e.leadId ?? null,
      proposalId: e.proposalId ?? null,
      memberId: e.actor?.id ?? null,
      slackSent,
    });
  } catch {
    console.error("activity_insert_error", { kind: e.kind });
  }
}
