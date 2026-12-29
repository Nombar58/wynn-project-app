"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { ActionState } from "@/lib/validation/common";

/**
 * useActionState for our forms, without React's automatic reset: React clears a <form action> after every
 * submission, which would wipe what the user typed when the server rejects it. Submitting from onSubmit
 * avoids that; `action` stays on the form for submits made before hydration.
 * It also marks the form data-dirty while it holds unsaved input (see lib/unsaved.ts).
 */
export function useFormAction(fn: (state: ActionState, form: FormData) => Promise<ActionState>) {
  const [state, action, pending] = useActionState<ActionState, FormData>(fn, {});
  const form = useRef<HTMLFormElement | null>(null);
  const onChange = (ev: FormEvent<HTMLFormElement>) => {
    ev.currentTarget.dataset.dirty = "1";
  };
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    form.current = ev.currentTarget;
    delete ev.currentTarget.dataset.dirty;
    const data = new FormData(ev.currentTarget);
    startTransition(() => action(data));
  };
  useEffect(() => {
    if (!state.error || !form.current) return;
    form.current.dataset.dirty = "1";
    // the field at fault may be off screen, e.g. in the long job form
    form.current.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  return { state, pending, formProps: { action, onSubmit, onChange } };
}
