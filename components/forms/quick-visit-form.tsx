"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { useOutreach } from "@/components/providers/outreach-provider";
import { ChoiceGroup, controlClass, Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { nowInSingapore } from "@/lib/domain/dates";
import { emptyQuickVisit } from "@/lib/domain/form-defaults";
import { firstFieldError } from "@/lib/domain/form-errors";
import { doorStatusLabel, visitOutcomeLabel } from "@/lib/domain/labels";
import { quickVisitSchema } from "@/lib/domain/validation";
import type { DoorStatus, QuickVisitInput, VisitOutcome } from "@/lib/domain/types";
import { DOOR_STATUSES, VISIT_OUTCOMES } from "@/lib/domain/types";

export function QuickVisitForm() {
  const router = useRouter();
  const { submitQuickVisit, setHandoff, testMode, session } = useOutreach();
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useForm<QuickVisitInput>({
    resolver: zodResolver(quickVisitSchema),
    defaultValues: emptyQuickVisit("pending-key"),
  });
  const values = form.watch();

  useEffect(() => {
    const now = nowInSingapore();
    form.setValue("idempotencyKey", crypto.randomUUID());
    form.setValue("visitDate", now.date);
    form.setValue("visitTime", now.time);
  }, [form]);

  useEffect(() => {
    if (!form.formState.isDirty) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [form.formState.isDirty]);

  function onInvalid(errors: FieldErrors<QuickVisitInput>) {
    setError(firstFieldError(errors)?.message ?? "Check the visit form and try again.");
  }

  async function onSubmit(input: QuickVisitInput) {
    if (testMode && !input.fictitiousConfirmed) {
      setError("Confirm that this submission uses fictitious information only.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await submitQuickVisit(input);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(result.data?.message ?? "Record saved");
  }

  function retain(clearUnit: boolean) {
    const now = nowInSingapore();
    form.reset({
      ...emptyQuickVisit(crypto.randomUUID()),
      blockNumber: values.blockNumber,
      streetName: values.streetName,
      unitNumber: clearUnit ? "" : values.unitNumber,
      postalCode: values.postalCode,
      visitDate: now.date,
      visitTime: now.time,
    });
    setSaved(null);
  }

  if (saved) {
    return (
      <section className="rounded-2xl bg-leaf-soft p-5" role="status" aria-live="polite">
        <h2 className="text-2xl font-bold text-leaf">Record saved</h2>
        <p className="mt-2">{saved}</p>
        <div className="mt-4 grid gap-2">
          <Button type="button" onClick={() => retain(true)}>
            Add next unit
          </Button>
          <Button type="button" variant="outline" onClick={() => retain(false)}>
            Record another visit
          </Button>
          <Button
            type="button"
            variant="leaf"
            onClick={() => {
              setHandoff({
                blockNumber: values.blockNumber,
                streetName: values.streetName,
                unitNumber: values.unitNumber,
                visitDate: values.visitDate,
                visitTime: values.visitTime,
                doorStatus: values.doorStatus,
                visitOutcome: values.visitOutcome,
                remarks: values.remarks,
              });
              router.push("/visits/full");
            }}
          >
            Complete household profile
          </Button>
        </div>
      </section>
    );
  }

  return (
    <form data-testid="quick-visit-form" className="min-w-0 rounded-2xl bg-white p-4 shadow-sm" onSubmit={form.handleSubmit(onSubmit, onInvalid)} autoComplete="off">
      <p className="mb-4 text-sm text-ink/70">Signed in as {session?.displayName}. Date, time, and your name are filled in for you. A closed door is not recorded as locked.</p>
      <Field label="Block number" htmlFor="blockNumber" error={form.formState.errors.blockNumber?.message}>
        <input id="blockNumber" className={controlClass} {...form.register("blockNumber")} />
      </Field>
      <Field label="Street name" htmlFor="streetName" error={form.formState.errors.streetName?.message}>
        <input id="streetName" className={controlClass} {...form.register("streetName")} />
      </Field>
      <Field label="Unit number" htmlFor="unitNumber" hint="Leading zeros are kept, for example 02-15." error={form.formState.errors.unitNumber?.message}>
        <input id="unitNumber" className={controlClass} autoCapitalize="characters" {...form.register("unitNumber")} />
      </Field>
      <Field label="Postal code" htmlFor="postalCode" hint="Optional.">
        <input id="postalCode" className={controlClass} inputMode="numeric" {...form.register("postalCode")} />
      </Field>
      <Field label="Visit date" htmlFor="visitDate" error={form.formState.errors.visitDate?.message}>
        <input id="visitDate" type="date" className={controlClass} {...form.register("visitDate")} />
      </Field>
      <Field label="Visit time" htmlFor="visitTime" error={form.formState.errors.visitTime?.message}>
        <input id="visitTime" type="time" className={controlClass} {...form.register("visitTime")} />
      </Field>
      <ChoiceGroup
        label="Door status"
        value={values.doorStatus}
        options={DOOR_STATUSES.map((status) => ({ value: status, label: doorStatusLabel[status] }))}
        onChange={(value) => form.setValue("doorStatus", value as DoorStatus, { shouldValidate: true, shouldDirty: true })}
      />
      <ChoiceGroup
        label="Visit outcome"
        value={values.visitOutcome}
        options={VISIT_OUTCOMES.map((outcome) => ({ value: outcome, label: visitOutcomeLabel[outcome] }))}
        onChange={(value) => form.setValue("visitOutcome", value as VisitOutcome, { shouldValidate: true, shouldDirty: true })}
      />
      <Field label="Remarks" htmlFor="remarks" hint="Optional. Do not record NRIC numbers or dates of birth." error={form.formState.errors.remarks?.message}>
        <textarea id="remarks" className={`${controlClass} min-h-28 py-3`} {...form.register("remarks")} />
      </Field>
      {testMode ? (
        <label className="mb-4 flex min-h-12 items-start gap-3 text-base font-semibold">
          <input type="checkbox" className="mt-1 h-5 w-5" {...form.register("fictitiousConfirmed")} />
          I confirm this record is fictitious and that I am not entering real resident information.
        </label>
      ) : null}
      {error ? (
        <p data-testid="form-error" className="mb-3 font-semibold text-banner" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={busy} aria-busy={busy}>
        {busy ? "Saving…" : "Save visit"}
      </Button>
    </form>
  );
}
