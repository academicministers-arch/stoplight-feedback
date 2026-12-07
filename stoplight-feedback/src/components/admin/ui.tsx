"use client";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useActionState, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ActionResult = { error?: string; ok?: string } | undefined;
type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

export function SubmitButton({ children, className = "btn-primary btn-sm", pendingText }: { children: ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={className}>{pending ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />{pendingText ?? "Working…"}</> : children}</button>;
}

/** A form wired to a server action that shows its success / error message inline. */
export function ActionForm({ action, children, className, encType }: { action: Action; children: ReactNode; className?: string; encType?: string }) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className} encType={encType}>
      {children}
      {state?.error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{state.error}</p>}
      {state?.ok && <p className="mt-3 rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800" role="status">{state.ok}</p>}
    </form>
  );
}

/** Button that asks for confirmation, then runs a server action. */
export function ConfirmAction({ action, fields, label, title, description, confirmLabel = "Confirm", danger = false, className = "btn-outline btn-sm" }: {
  action: Action; fields?: Record<string, string>; label: ReactNode; title: string; description: ReactNode; confirmLabel?: string; danger?: boolean; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionResult, FormData>(async (prev, fd) => {
    const r = await action(prev, fd);
    if (!r?.error) setOpen(false);
    return r;
  }, undefined);
  return (
    <>
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger asChild><button type="button" className={className}>{label}</button></AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-ink/40" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[61] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 admin-ui admin-dialog rounded-3xl bg-white p-6 shadow-2xl">
          <AlertDialog.Title className="font-display text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild><div className="mt-2 text-sm text-ink-soft">{description}</div></AlertDialog.Description>
          {state?.error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{state.error}</p>}
          <form action={formAction} className="mt-6 flex justify-end gap-2">
            {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <AlertDialog.Cancel asChild><button type="button" className="btn-outline btn-sm">Cancel</button></AlertDialog.Cancel>
            <SubmitButton className={cn("btn-sm", danger ? "btn-danger" : "btn-primary")}>{confirmLabel}</SubmitButton>
          </form>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
    {state?.ok && <span className="basis-full rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800" role="status">{state.ok}</span>}
    </>
  );
}

/** Confirmation dialog for client-side actions (e.g. removing a question from the editor before saving). */
export function ConfirmLocal({ onConfirm, label, title, description, confirmLabel = "Delete", className = "btn-outline btn-sm", ariaLabel }: {
  onConfirm: () => void; label: ReactNode; title: string; description: ReactNode; confirmLabel?: string; className?: string; ariaLabel?: string;
}) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild><button type="button" className={className} aria-label={ariaLabel}>{label}</button></AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-ink/40" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[61] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 admin-ui admin-dialog rounded-3xl bg-white p-6 shadow-2xl">
          <AlertDialog.Title className="font-display text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild><div className="mt-2 text-sm text-ink-soft">{description}</div></AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><button type="button" className="btn-outline btn-sm">Cancel</button></AlertDialog.Cancel>
            <AlertDialog.Action asChild><button type="button" onClick={onConfirm} className="btn-danger btn-sm">{confirmLabel}</button></AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
