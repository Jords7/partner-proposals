"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="mt-5 space-y-3">
      <input className="input" type="email" name="email" placeholder="Email" required autoComplete="email" />
      <input className="input" type="password" name="password" placeholder="Password" required autoComplete="current-password" />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Signing in" : "Sign in"}
      </button>
      <p className="text-xs text-muted">Forgotten it? Ask the other person for a new sign in link from Settings.</p>
    </form>
  );
}
