"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { login } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="mt-6 space-y-4">
      <div><label htmlFor="email" className="label">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="field" /></div>
      <div><label htmlFor="password" className="label">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className="field" /></div>
      {state?.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in…</> : "Sign in"}</button>
    </form>
  );
}
