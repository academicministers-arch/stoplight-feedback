"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { createFirstOwner } from "../actions";

export function SetupForm() {
  const [state, action, pending] = useActionState(createFirstOwner, undefined);
  return (
    <form action={action} className="mt-6 space-y-4">
      <div><label htmlFor="token" className="label">Setup token</label><input id="token" name="token" type="password" required autoComplete="off" className="field" /></div>
      <div><label htmlFor="name" className="label">Your name</label><input id="name" name="name" required autoComplete="name" className="field" /></div>
      <div><label htmlFor="email" className="label">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="field" /></div>
      <div><label htmlFor="password" className="label">Password</label><input id="password" name="password" type="password" required minLength={12} autoComplete="new-password" className="field" /><p className="hint">At least 12 characters, with letters and numbers.</p></div>
      <div><label htmlFor="confirm" className="label">Confirm password</label><input id="confirm" name="confirm" type="password" required autoComplete="new-password" className="field" /></div>
      {state?.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating…</> : "Create administrator"}</button>
    </form>
  );
}
