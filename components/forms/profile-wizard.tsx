"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useFieldArray, useForm, type FieldErrors } from "react-hook-form";
import { useOutreach } from "@/components/providers/outreach-provider";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChoiceGroup, controlClass, Field } from "@/components/ui/field";
import { calculatedHouseholdSize, householdSizeWarning, spouseResides } from "@/lib/domain/household";
import { resolveChildCountChange } from "@/lib/domain/children";
import { nowInSingapore } from "@/lib/domain/dates";
import { emptyProfile } from "@/lib/domain/form-defaults";
import { PROFILE_STEPS as STEPS, profileValidationBanner } from "@/lib/domain/form-errors";
import { agePhrase, ageStatusLabel, compositionLabel, doorStatusLabel, genderLabel, genderShort, housingLabel, visitOutcomeLabel } from "@/lib/domain/labels";
import { profileSchema } from "@/lib/domain/validation";
import type { AgeStatus, Gender, Member, ProfileInput } from "@/lib/domain/types";
import { AGE_STATUSES, COMPOSITIONS, GENDERS, HOUSING_TYPES } from "@/lib/domain/types";

export function ProfileWizard({ mode }: { mode: ProfileInput["mode"] }) {
  const { submitProfile, testMode, view, handoff, setHandoff } = useOutreach();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [invalidStep, setInvalidStep] = useState<number | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: emptyProfile(mode, "pending-key") });
  const children = useFieldArray({ control: form.control, name: "children" });
  const assistance = useFieldArray({ control: form.control, name: "assistanceRecords" });
  const needs = useFieldArray({ control: form.control, name: "needs" });
  const values = form.watch();

  useEffect(() => {
    const now = nowInSingapore();
    form.setValue("idempotencyKey", crypto.randomUUID());
    form.setValue("visitDate", handoff?.visitDate || now.date);
    form.setValue("visitTime", handoff?.visitTime || now.time);
    if (handoff) {
      form.setValue("blockNumber", handoff.blockNumber);
      form.setValue("streetName", handoff.streetName);
      form.setValue("unitNumber", handoff.unitNumber);
      form.setValue("doorStatus", handoff.doorStatus);
      form.setValue("visitOutcome", handoff.visitOutcome);
      form.setValue("remarks", handoff.remarks);
      setHandoff(null);
    }
  }, [form, handoff, setHandoff]);

  const previewMembers: Pick<Member, "residesInHousehold" | "recordStatus">[] = [
    ...(spouseResides(values.husband.ageStatus) ? [{ residesInHousehold: true, recordStatus: "current" as const }] : []),
    ...(spouseResides(values.wife.ageStatus) ? [{ residesInHousehold: true, recordStatus: "current" as const }] : []),
    ...values.children.map(() => ({ residesInHousehold: true, recordStatus: "current" as const })),
    ...values.others.filter((member) => member.relationship && member.resides).map(() => ({ residesInHousehold: true, recordStatus: "current" as const })),
  ];
  const calculated = calculatedHouseholdSize(previewMembers);
  const reported = values.reportedHouseholdSize.trim() ? Number(values.reportedHouseholdSize) : null;
  const warning = householdSizeWarning(Number.isNaN(reported) ? null : reported, calculated);

  function applyChildCount(nextCount: number, confirmRemoval: boolean) {
    const result = resolveChildCountChange(values.children, nextCount, confirmRemoval);
    if (!result.ok) {
      setPendingCount(nextCount);
      return;
    }
    form.setValue("children", result.children, { shouldDirty: true });
    setPendingCount(null);
  }

  function onInvalid(errors: FieldErrors<ProfileInput>) {
    const banner = profileValidationBanner(errors);
    if (!banner) {
      setInvalidStep(null);
      setError("Check the earlier steps and try again.");
      return;
    }
    setInvalidStep(banner.stepIndex);
    setError(banner.banner);
  }

  async function onSubmit(input: ProfileInput) {
    setInvalidStep(null);
    if (testMode && !input.fictitiousConfirmed) {
      setError("Confirm that this submission uses fictitious information only.");
      setStep(6);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await submitProfile({ ...input, mode });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(result.data?.message ?? "Record saved");
  }

  if (saved) {
    return (
      <section className="rounded-2xl bg-leaf-soft p-5" role="status">
        <h2 className="text-2xl font-bold text-leaf">Record saved</h2>
        <p className="mt-2">{saved}</p>
      </section>
    );
  }

  return (
    <form className="min-w-0 rounded-2xl bg-white p-4 shadow-sm" onSubmit={form.handleSubmit(onSubmit, onInvalid)} autoComplete="off">
      <p className="text-sm font-semibold text-navy">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>
      <div className="my-3 h-2 rounded-full bg-line" aria-hidden>
        <div className="h-2 rounded-full bg-leaf" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      {step === 0 ? (
        <>
          {mode === "event" ? (
            <>
              <Field label="Event" htmlFor="eventId">
                <select id="eventId" className={controlClass} {...form.register("eventId")}>
                  <option value="">Choose an event, or describe it below</option>
                  {view?.events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.eventName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Event name if it is not listed" htmlFor="adHocEventName" error={form.formState.errors.adHocEventName?.message}>
                <input id="adHocEventName" className={controlClass} {...form.register("adHocEventName")} />
              </Field>
              <Field label="Event location" htmlFor="eventLocation">
                <input id="eventLocation" className={controlClass} {...form.register("eventLocation")} />
              </Field>
            </>
          ) : (
            <ChoiceGroup
              label="Door status"
              value={values.doorStatus}
              options={Object.entries(doorStatusLabel).map(([value, label]) => ({ value, label }))}
              onChange={(value) => form.setValue("doorStatus", value as ProfileInput["doorStatus"], { shouldDirty: true })}
            />
          )}
          <ChoiceGroup
            label="Visit outcome"
            value={values.visitOutcome}
            options={Object.entries(visitOutcomeLabel).map(([value, label]) => ({ value, label }))}
            onChange={(value) => form.setValue("visitOutcome", value as ProfileInput["visitOutcome"], { shouldDirty: true })}
          />
          <Field label="Visit date" htmlFor="visitDate" error={form.formState.errors.visitDate?.message}>
            <input id="visitDate" type="date" className={controlClass} {...form.register("visitDate")} />
          </Field>
          <Field label="Visit time" htmlFor="visitTime" error={form.formState.errors.visitTime?.message}>
            <input id="visitTime" type="time" className={controlClass} {...form.register("visitTime")} />
          </Field>
        </>
      ) : null}
      {step === 1 ? (
        <>
          <Field label="Block number" htmlFor="blockNumber" error={form.formState.errors.blockNumber?.message}>
            <input id="blockNumber" className={controlClass} {...form.register("blockNumber")} />
          </Field>
          <Field label="Street name" htmlFor="streetName" error={form.formState.errors.streetName?.message}>
            <input id="streetName" className={controlClass} {...form.register("streetName")} />
          </Field>
          <Field label="Unit number" htmlFor="unitNumber" hint="Leading zeros are kept." error={form.formState.errors.unitNumber?.message}>
            <input id="unitNumber" className={controlClass} {...form.register("unitNumber")} />
          </Field>
          <Field label="Postal code" htmlFor="postalCode" hint="Optional.">
            <input id="postalCode" inputMode="numeric" className={controlClass} {...form.register("postalCode")} />
          </Field>
          <Field label="Housing type" htmlFor="housingType">
            <select id="housingType" className={controlClass} {...form.register("housingType")}>
              <option value="">Select</option>
              {HOUSING_TYPES.map((item) => (
                <option key={item} value={item}>
                  {housingLabel[item]}
                </option>
              ))}
            </select>
          </Field>
        </>
      ) : null}
      {step === 2 ? (
        <>
          <Field label="Resident name" htmlFor="contactName" hint="Optional. Do not infer race from a name.">
            <input id="contactName" className={controlClass} autoComplete="off" {...form.register("contactName")} />
          </Field>
          <Field label="Contact number" htmlFor="contactNumber" hint="Optional." error={form.formState.errors.contactNumber?.message}>
            <input id="contactNumber" className={controlClass} inputMode="tel" autoComplete="off" {...form.register("contactNumber")} />
          </Field>
          <Field label="Preferred language" htmlFor="preferredLanguage">
            <select id="preferredLanguage" className={controlClass} {...form.register("preferredLanguage")}>
              <option value="">Select</option>
              <option value="english">English</option>
              <option value="mandarin">Mandarin</option>
              <option value="malay">Malay</option>
              <option value="tamil">Tamil</option>
              <option value="chinese_dialect">Chinese dialect</option>
              <option value="other">Other</option>
              <option value="unknown">Unknown</option>
            </select>
          </Field>
          <Field label="Preferred contact method" htmlFor="preferredContactMethod">
            <select id="preferredContactMethod" className={controlClass} {...form.register("preferredContactMethod")}>
              <option value="">Select</option>
              <option value="telephone">Telephone</option>
              <option value="sms">SMS</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="in_person">In-person visit</option>
              <option value="no_preference">No preference</option>
              <option value="do_not_contact">Do not contact</option>
              <option value="unknown">Unknown</option>
            </select>
          </Field>
          <Field label="Race" htmlFor="race" hint="Optional and self-declared. Do not infer race.">
            <select id="race" className={controlClass} {...form.register("race")}>
              <option value="">Select</option>
              <option value="chinese">Chinese</option>
              <option value="malay">Malay</option>
              <option value="indian">Indian</option>
              <option value="eurasian">Eurasian</option>
              <option value="other">Other</option>
              <option value="mixed">Mixed</option>
              <option value="unknown">Unknown</option>
              <option value="prefer_not_to_disclose">Prefer not to disclose</option>
            </select>
          </Field>
          <Field label="Household composition" htmlFor="composition">
            <select id="composition" className={controlClass} {...form.register("composition")}>
              <option value="">Select</option>
              {COMPOSITIONS.map((item) => (
                <option key={item} value={item}>
                  {compositionLabel[item]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Reported household size" htmlFor="reportedHouseholdSize" hint="Optional if the full composition is unknown." error={form.formState.errors.reportedHouseholdSize?.message}>
            <input id="reportedHouseholdSize" inputMode="numeric" className={controlClass} {...form.register("reportedHouseholdSize")} />
          </Field>
        </>
      ) : null}
      {step === 3 ? (
        <>
          <SpouseFields title="Husband" prefix="husband" form={form} />
          <SpouseFields title="Wife" prefix="wife" form={form} />
          <p className="mb-3 text-sm text-ink/70">Leave husband or wife as Not applicable when that person is not part of the household. Other arrangements can be added below.</p>
          <Field label="Number of children staying together" htmlFor="childCount">
            <input
              id="childCount"
              inputMode="numeric"
              className={controlClass}
              value={values.children.length}
              onChange={(event) => applyChildCount(Number(event.target.value || 0), false)}
            />
          </Field>
          <div className="mb-4 grid gap-2">
            <Button type="button" variant="outline" onClick={() => applyChildCount(values.children.length + 1, false)}>
              Add child
            </Button>
          </div>
          <ol className="mb-4 grid gap-3">
            {children.fields.map((field, index) => (
              <li key={field.id} className="rounded-xl border border-line p-3">
                <p className="font-semibold">Child {index + 1}</p>
                <Field label="Gender" htmlFor={`child-gender-${index}`} error={form.formState.errors.children?.[index]?.gender?.message}>
                  <select id={`child-gender-${index}`} className={controlClass} {...form.register(`children.${index}.gender`)}>
                    <option value="">Select</option>
                    {GENDERS.map((gender) => (
                      <option key={gender} value={gender}>
                        {genderLabel[gender]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Age in years" htmlFor={`child-years-${index}`} error={form.formState.errors.children?.[index]?.ageYears?.message}>
                  <input id={`child-years-${index}`} inputMode="numeric" className={controlClass} {...form.register(`children.${index}.ageYears`)} />
                </Field>
                <Field label="Age in months" htmlFor={`child-months-${index}`} hint="Only for infants under one year." error={form.formState.errors.children?.[index]?.ageMonths?.message}>
                  <input id={`child-months-${index}`} inputMode="numeric" className={controlClass} {...form.register(`children.${index}.ageMonths`)} />
                </Field>
                <Field label="Age certainty" htmlFor={`child-certainty-${index}`} error={form.formState.errors.children?.[index]?.ageCertainty?.message}>
                  <select id={`child-certainty-${index}`} className={controlClass} {...form.register(`children.${index}.ageCertainty`)}>
                    <option value="exact">Exact</option>
                    <option value="approximate">Approximate</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </Field>
                <Button type="button" variant="outline" onClick={() => applyChildCount(index, false)}>
                  Remove child
                </Button>
              </li>
            ))}
          </ol>
          <div className="mb-4 rounded-xl bg-paper p-3">
            <p className="font-semibold">Children summary</p>
            <ol className="mt-2">
              {values.children.map((child, index) => (
                <li key={`${child.gender}-${index}`}>
                  {index + 1}. {child.gender ? genderShort[child.gender as Gender] : "—"}, {agePhrase(child.ageYears ? Number(child.ageYears) : null, child.ageMonths ? Number(child.ageMonths) : null, child.ageCertainty)}
                </li>
              ))}
            </ol>
          </div>
          <OtherMembers form={form} />
          <p className="rounded-xl bg-leaf-soft p-3 text-sm">
            Recorded household size: <strong>{calculated}</strong>
            {warning ? <span className="mt-1 block font-semibold">{warning}</span> : null}
          </p>
        </>
      ) : null}
      {step === 4 ? (
        <>
          <Field label="Current assistance status" htmlFor="currentAssistanceStatus" hint="Unknown is not the same as no assistance." error={form.formState.errors.currentAssistanceStatus?.message}>
            <select id="currentAssistanceStatus" className={controlClass} {...form.register("currentAssistanceStatus")}>
              <option value="">Select</option>
              <option value="receiving">Receiving assistance</option>
              <option value="no_current_assistance">No current assistance</option>
              <option value="unknown">Unknown</option>
              <option value="prefer_not_to_disclose">Prefer not to disclose</option>
            </select>
          </Field>
          {assistance.fields.map((field, index) => (
            <div key={field.id} className="mb-3 rounded-xl border border-line p-3">
              <Field label="Assistance category" htmlFor={`assist-${index}`} error={form.formState.errors.assistanceRecords?.[index]?.categoryId?.message}>
                <select id={`assist-${index}`} className={controlClass} {...form.register(`assistanceRecords.${index}.categoryId`)}>
                  <option value="">Select</option>
                  {view?.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.categoryName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Description" htmlFor={`assist-desc-${index}`}>
                <input id={`assist-desc-${index}`} className={controlClass} {...form.register(`assistanceRecords.${index}.description`)} />
              </Field>
              <Field label="Provider" htmlFor={`assist-provider-${index}`}>
                <input id={`assist-provider-${index}`} className={controlClass} {...form.register(`assistanceRecords.${index}.provider`)} />
              </Field>
              <Button type="button" variant="outline" onClick={() => assistance.remove(index)}>
                Remove assistance
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => assistance.append({ categoryId: "", description: "", provider: "", frequency: "monthly", startDate: "", endDate: "", status: "receiving", remarks: "" })}
          >
            Add assistance record
          </Button>
        </>
      ) : null}
      {step === 5 ? (
        <>
          <Field label="Additional assistance" htmlFor="additionalAssistanceStatus" error={form.formState.errors.additionalAssistanceStatus?.message}>
            <select id="additionalAssistanceStatus" className={controlClass} {...form.register("additionalAssistanceStatus")}>
              <option value="">Select</option>
              <option value="needs_identified">Needs identified</option>
              <option value="none_required">No additional assistance required</option>
              <option value="unknown">Unknown</option>
            </select>
          </Field>
          {needs.fields.map((field, index) => (
            <div key={field.id} className="mb-3 rounded-xl border border-line p-3">
              <Field label="Need category" htmlFor={`need-${index}`} error={form.formState.errors.needs?.[index]?.categoryId?.message}>
                <select id={`need-${index}`} className={controlClass} {...form.register(`needs.${index}.categoryId`)}>
                  <option value="">Select</option>
                  {view?.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.categoryName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Description" htmlFor={`need-desc-${index}`}>
                <input id={`need-desc-${index}`} className={controlClass} {...form.register(`needs.${index}.description`)} />
              </Field>
              <Field label="Urgency" htmlFor={`need-urgency-${index}`}>
                <select id={`need-urgency-${index}`} className={controlClass} {...form.register(`needs.${index}.urgency`)}>
                  <option value="routine">Routine</option>
                  <option value="priority">Priority</option>
                  <option value="urgent">Urgent — coordinator review required</option>
                </select>
              </Field>
              <p className="mb-3 text-sm">Urgent requests are reviewed by a person. This form does not decide eligibility, and race is not used.</p>
              <Button type="button" variant="outline" onClick={() => needs.remove(index)}>
                Remove need
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => needs.append({ categoryId: "", description: "", residentRequested: "unknown", urgency: "routine", followUpRequired: false, suggestedProvider: "", remarks: "" })}
          >
            Add assistance need
          </Button>
          <label className="mt-4 flex min-h-12 items-start gap-3 font-semibold">
            <input type="checkbox" className="mt-1 h-5 w-5" {...form.register("followUp.enabled")} />
            Follow-up required
          </label>
          <Field label="Follow-up description" htmlFor="followDescription" error={form.formState.errors.followUp?.description?.message}>
            <textarea id="followDescription" className={`${controlClass} min-h-24 py-3`} {...form.register("followUp.description")} />
          </Field>
          <Field label="Target date" htmlFor="dueDate" hint="Optional." error={form.formState.errors.followUp?.dueDate?.message}>
            <input id="dueDate" type="date" className={controlClass} {...form.register("followUp.dueDate")} />
          </Field>
        </>
      ) : null}
      {step === 6 ? (
        <>
          <div className="mb-4 rounded-xl bg-paper p-3 text-sm">
            <p className="font-semibold">{view?.settings.noticeVersion}</p>
            <p className="mt-2 whitespace-pre-wrap">{view?.settings.noticeText}</p>
          </div>
          <Field label="Data collection notice" htmlFor="noticeAcknowledgement" error={form.formState.errors.noticeAcknowledgement?.message}>
            <select id="noticeAcknowledgement" className={controlClass} {...form.register("noticeAcknowledgement")}>
              <option value="">Select</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="declined">Declined to provide information</option>
              <option value="not_recorded">Not recorded</option>
            </select>
          </Field>
          <div className="mb-4 grid gap-2 text-sm">
            {(["TT", "HH", "MMB"] as const).map((type) => (
              <Field key={type} label={`${view?.settings.classificationDefinitions[type].label ?? type} — definition to be confirmed`} htmlFor={type}>
                <select id={type} className={controlClass} {...form.register(`classifications.${type}`)}>
                  <option value="">Select</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                  <option value="unknown">Unknown</option>
                  <option value="not_applicable">Not applicable</option>
                </select>
              </Field>
            ))}
          </div>
          {testMode ? (
            <label className="mb-4 flex min-h-12 items-start gap-3 font-semibold">
              <input type="checkbox" className="mt-1 h-5 w-5" {...form.register("fictitiousConfirmed")} />
              I confirm this record is fictitious and that I am not entering real resident information.
            </label>
          ) : null}
        </>
      ) : null}
      {error && step !== 6 ? (
        <p className="mb-3 font-semibold text-banner" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-4 grid gap-2">
        {step > 0 ? (
          <Button type="button" variant="outline" onClick={() => setStep((current) => current - 1)}>
            Back
          </Button>
        ) : null}
        {step < 6 ? (
          <Button
            type="button"
            onClick={() => {
              if (step === 1 && (!values.blockNumber.trim() || !values.streetName.trim() || !values.unitNumber.trim())) {
                setInvalidStep(null);
                setError("Enter the block, street, and unit.");
                return;
              }
              setError(null);
              setInvalidStep(null);
              setStep((current) => current + 1);
            }}
          >
            Next
          </Button>
        ) : (
          <>
            {error ? (
              <div data-testid="form-error" role="alert" className="rounded-xl border-2 border-banner bg-white p-3">
                <p className="font-semibold text-banner">{error}</p>
                {invalidStep != null && invalidStep < step ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      setStep(invalidStep);
                      requestAnimationFrame(() => document.getElementById("main")?.scrollIntoView({ block: "start" }));
                    }}
                  >
                    Go to Step {invalidStep + 1}
                  </Button>
                ) : null}
              </div>
            ) : null}
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy ? "Saving…" : "Submit household profile"}
            </Button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={pendingCount != null}
        title="Remove child details?"
        body="Reducing the number of children will remove details you already entered."
        confirmLabel="Remove entered children"
        onCancel={() => setPendingCount(null)}
        onConfirm={() => pendingCount != null && applyChildCount(pendingCount, true)}
      />
    </form>
  );
}

function SpouseFields({ title, prefix, form }: { title: string; prefix: "husband" | "wife"; form: ReturnType<typeof useForm<ProfileInput>> }) {
  return (
    <div className="mb-4 rounded-xl border border-line p-3">
      <Field label={`${title} — age`} htmlFor={`${prefix}-status`}>
        <select id={`${prefix}-status`} className={controlClass} {...form.register(`${prefix}.ageStatus`)}>
          {AGE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {ageStatusLabel[status as AgeStatus]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={`${title}'s age in years`} htmlFor={`${prefix}-years`} error={form.formState.errors[prefix]?.ageYears?.message}>
        <input id={`${prefix}-years`} inputMode="numeric" className={controlClass} {...form.register(`${prefix}.ageYears`)} />
      </Field>
    </div>
  );
}

function OtherMembers({ form }: { form: ReturnType<typeof useForm<ProfileInput>> }) {
  const others = useFieldArray({ control: form.control, name: "others" });
  return (
    <div className="my-4">
      <h3 className="mb-2 text-lg font-bold">Other household members</h3>
      {others.fields.map((field, index) => (
        <div key={field.id} className="mb-3 rounded-xl border border-line p-3">
          <Field label="Relationship" htmlFor={`other-rel-${index}`}>
            <select id={`other-rel-${index}`} className={controlClass} {...form.register(`others.${index}.relationship`)}>
              <option value="">Select</option>
              <option value="father">Father</option>
              <option value="mother">Mother</option>
              <option value="grandfather">Grandfather</option>
              <option value="grandmother">Grandmother</option>
              <option value="grandchild">Grandchild</option>
              <option value="sibling">Sibling</option>
              <option value="relative">Relative</option>
              <option value="caregiver">Caregiver</option>
              <option value="domestic_helper">Domestic helper</option>
              <option value="other">Other</option>
              <option value="unknown">Unknown</option>
            </select>
          </Field>
          <Field label="Gender" htmlFor={`other-gender-${index}`}>
            <select id={`other-gender-${index}`} className={controlClass} {...form.register(`others.${index}.gender`)}>
              <option value="">Select</option>
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {genderLabel[gender]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Age" htmlFor={`other-age-${index}`} error={form.formState.errors.others?.[index]?.ageYears?.message}>
            <input id={`other-age-${index}`} inputMode="numeric" className={controlClass} {...form.register(`others.${index}.ageYears`)} />
          </Field>
          <Button type="button" variant="outline" onClick={() => others.remove(index)}>
            Remove member
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => others.append({ relationship: "", gender: "", ageYears: "", ageCertainty: "exact", resides: true })}>
        Add household member
      </Button>
    </div>
  );
}
