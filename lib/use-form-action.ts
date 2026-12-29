"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { ActionState } from "@/lib/validation/common";

/**
 * useActionState for our forms, without React's automatic reset: React clears a <form action> after every
 * submission, which would wipe what the user typed when the server rejects it. Submitting from onSubmit
 * avoids that; `action` stays on the form for submits made before hydration.
 */
export function useFormAction(fn: (state: ActionState, form: FormData) => Promise<ActionState>) {
  const [state, action, pending] = useActionState<ActionState, FormData>(fn, {});
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget);
    startTransition(() => action(data));
  };
  return { state, pending, formProps: { action, onSubmit } };
}
