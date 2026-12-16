"use client";

import { useActionState } from "react";
import { setPassword, type SetPasswordState } from "@/app/actions";

export function WelcomeForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setPassword, {});
  return (
    <form action={action} className="mt-5 space-y-3">
      <input type="hidden" name="token" value={token} />
      <input className="input" type="password" name="password" placeholder="New password" minLength={12} required autoComplete="new-password" />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Saving" : "Save and sign in"}
      </button>
    </form>
  );
}
