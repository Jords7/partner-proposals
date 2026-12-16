"use client";

import { useActionState } from "react";
import { createInviteLink, type InviteState } from "@/app/actions";
import { CopyLink } from "./copy-link";

export function InviteLink({ memberId, label }: { memberId: string; label: string }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(createInviteLink, {});
  return (
    <div className="space-y-2">
      <form action={action}>
        <input type="hidden" name="memberId" value={memberId} />
        <button className="btn-ghost btn-sm" disabled={pending}>
          {label}
        </button>
      </form>
      {state.error && <p className="text-xs text-bad">{state.error}</p>}
      {state.url && (
        <>
          <CopyLink url={state.url} />
          <p className="text-xs text-muted">Works once, for 7 days. Shown only now. Send it yourself.</p>
        </>
      )}
    </div>
  );
}
