import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isPasscodeTestEmail } from "@/lib/domain/passcode-auth";
import { createSeedState } from "@/lib/demo/seed";
import type { AppState, Profile, Session } from "@/lib/domain/types";

type Row = Record<string, unknown>;

function text(row: Row, key: string): string {
  return typeof row[key] === "string" ? row[key] : "";
}

function nullable(row: Row, key: string): string | null {
  return typeof row[key] === "string" ? row[key] : null;
}

export async function loadAuthorizedState(supabase: SupabaseClient): Promise<{ session: Session | null; state: AppState | null; environment: "test" | "production" | null; error?: string }> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { session: null, state: null, environment: null };
  await supabase.rpc("link_profile_for_current_user");
  const { data: profileRow, error: profileError } = await supabase.from("profiles").select("*").eq("auth_user_id", authData.user.id).maybeSingle();
  if (profileError) return { session: null, state: null, environment: null, error: "The profile could not be read." };
  if (!profileRow || profileRow.account_status === "deactivated") return { session: null, state: null, environment: null };
  const passcodeTestAccount = isPasscodeTestEmail(String(profileRow.email ?? "")) || authData.user.app_metadata?.cdwf_passcode_test === true;
  const session: Session = {
    userId: profileRow.id,
    role: profileRow.role,
    displayName: profileRow.display_name,
    email: profileRow.email,
    accountStatus: profileRow.account_status,
    ...(passcodeTestAccount ? { passcodeTestAccount: true } : {}),
  };
  const [users, blocks, units, households, members, visits, submissions, events, categories, assistance, needs, rendered, followUps, history, assignments, scopes, classifications, notices, audit, invitations, settingsRow] = await Promise.all([
    supabase.from("profiles").select("*"),
    supabase.from("residential_blocks").select("*"),
    supabase.from("residential_units").select("*"),
    supabase.from("households").select("*"),
    supabase.from("household_members").select("*"),
    supabase.from("outreach_visits").select("*"),
    supabase.from("household_profile_submissions").select("*"),
    supabase.from("events").select("*"),
    supabase.from("assistance_categories").select("*"),
    supabase.from("current_assistance").select("*"),
    supabase.from("assistance_needs").select("*"),
    supabase.from("assistance_rendered").select("*"),
    supabase.from("follow_ups").select("*"),
    supabase.from("follow_up_history").select("*"),
    supabase.from("household_assignments").select("*"),
    supabase.from("staff_block_assignments").select("*"),
    supabase.from("household_classifications").select("*"),
    supabase.from("data_collection_notices").select("*"),
    supabase.from("audit_logs").select("*"),
    supabase.from("invitations").select("*"),
    supabase.from("app_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  const base = createSeedState();
  const settings = settingsRow.data
    ? {
        ...base.settings,
        environment: settingsRow.data.environment === "production" ? "production" as const : "test" as const,
        allowTestReset: Boolean(settingsRow.data.allow_test_reset),
        smallCellThreshold: Number(settingsRow.data.small_cell_threshold ?? 5),
        ageThresholds: (settingsRow.data.age_thresholds ?? [60, 65, 80]) as [number, number, number],
        retentionMonths: Number(settingsRow.data.retention_months ?? 36),
        archiveAfterMonths: Number(settingsRow.data.archive_after_months ?? 24),
        noticeVersion: text(settingsRow.data, "notice_version"),
        noticeText: text(settingsRow.data, "notice_text"),
        referencePrefix: text(settingsRow.data, "reference_prefix") || "HH",
        requireAdminMfa: Boolean(settingsRow.data.require_admin_mfa),
        allowPasscodeSignIn: settingsRow.data.allow_passcode_signin == null ? base.settings.allowPasscodeSignIn : Boolean(settingsRow.data.allow_passcode_signin),
        raceReportingEnabled: Boolean(settingsRow.data.race_reporting_enabled),
        classificationDefinitions: settingsRow.data.classification_definitions ?? base.settings.classificationDefinitions,
        priorityLabels: settingsRow.data.priority_labels ?? base.settings.priorityLabels,
        updatedAt: text(settingsRow.data, "updated_at"),
      }
    : base.settings;
  const state: AppState = {
    users: ((users.data ?? []) as Row[]).map((row) => ({
      id: text(row, "id"),
      authUserId: nullable(row, "auth_user_id"),
      displayName: text(row, "display_name"),
      email: text(row, "email"),
      role: text(row, "role") as Profile["role"],
      accountStatus: text(row, "account_status") as Profile["accountStatus"],
      createdAt: text(row, "created_at"),
      updatedAt: text(row, "updated_at"),
    })),
    blocks: ((blocks.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), blockNumber: text(row, "block_number"), streetName: text(row, "street_name"), postalCode: nullable(row, "postal_code"), totalEligibleUnits: row.total_eligible_units == null ? null : Number(row.total_eligible_units), createdAt: text(row, "created_at"), updatedAt: text(row, "updated_at") })),
    units: ((units.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), blockId: text(row, "block_id"), unitNumber: text(row, "unit_number"), createdAt: text(row, "created_at"), updatedAt: text(row, "updated_at") })),
    households: ((households.data ?? []) as Row[]).map((row) => ({
      id: text(row, "id"), householdReference: text(row, "household_reference"), residentialUnitId: text(row, "residential_unit_id"), primaryContactName: nullable(row, "primary_contact_name"), contactNumber: nullable(row, "contact_number"), race: nullable(row, "race") as AppState["households"][number]["race"], preferredLanguage: nullable(row, "preferred_language") as AppState["households"][number]["preferredLanguage"], preferredContactMethod: nullable(row, "preferred_contact_method") as AppState["households"][number]["preferredContactMethod"], housingType: nullable(row, "housing_type") as AppState["households"][number]["housingType"], householdComposition: nullable(row, "household_composition") as AppState["households"][number]["householdComposition"], reportedHouseholdSize: row.reported_household_size == null ? null : Number(row.reported_household_size), currentAssistanceStatus: nullable(row, "current_assistance_status") as AppState["households"][number]["currentAssistanceStatus"], additionalAssistanceStatus: nullable(row, "additional_assistance_status") as AppState["households"][number]["additionalAssistanceStatus"], householdStatus: text(row, "household_status") as AppState["households"][number]["householdStatus"], particularsReportedAt: nullable(row, "particulars_reported_at"), lastVerifiedAt: nullable(row, "last_verified_at"), createdBy: text(row, "created_by"), createdAt: text(row, "created_at"), updatedAt: text(row, "updated_at"), archivedAt: nullable(row, "archived_at"),
    })),
    members: ((members.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), relationship: text(row, "relationship") as AppState["members"][number]["relationship"], gender: nullable(row, "gender") as AppState["members"][number]["gender"], reportedAgeYears: row.reported_age_years == null ? null : Number(row.reported_age_years), reportedAgeMonths: row.reported_age_months == null ? null : Number(row.reported_age_months), ageCertainty: (text(row, "age_certainty") || "unknown") as AppState["members"][number]["ageCertainty"], ageDisclosure: (text(row, "age_disclosure") || "unknown") as AppState["members"][number]["ageDisclosure"], ageReportedAt: nullable(row, "age_reported_at"), residesInHousehold: Boolean(row.resides_in_household), recordStatus: (text(row, "record_status") || "current") as AppState["members"][number]["recordStatus"], createdAt: text(row, "created_at"), updatedAt: text(row, "updated_at") })),
    visits: ((visits.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: nullable(row, "household_id"), residentialUnitId: text(row, "residential_unit_id"), outreachType: text(row, "outreach_type") as AppState["visits"][number]["outreachType"], eventId: nullable(row, "event_id"), adHocEventName: nullable(row, "ad_hoc_event_name"), visitDate: text(row, "visit_date"), visitTime: String(row.visit_time ?? "").slice(0, 5), doorStatus: text(row, "door_status") as AppState["visits"][number]["doorStatus"], visitOutcome: text(row, "visit_outcome") as AppState["visits"][number]["visitOutcome"], volunteerId: text(row, "volunteer_id"), remarks: text(row, "remarks"), verificationStatus: text(row, "verification_status") as AppState["visits"][number]["verificationStatus"], needsHouseholdLink: Boolean(row.needs_household_link), idempotencyKey: nullable(row, "idempotency_key"), createdAt: text(row, "created_at") })),
    submissions: ((submissions.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: nullable(row, "household_id"), outreachVisitId: text(row, "outreach_visit_id"), submittedProfile: row.submitted_profile as AppState["submissions"][number]["submittedProfile"], submittedBy: text(row, "submitted_by"), reviewStatus: text(row, "review_status") as AppState["submissions"][number]["reviewStatus"], reviewedBy: nullable(row, "reviewed_by"), reviewedAt: nullable(row, "reviewed_at"), createdAt: text(row, "created_at") })),
    events: ((events.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), eventName: text(row, "event_name"), eventDate: text(row, "event_date"), eventLocation: text(row, "event_location"), eventStatus: text(row, "event_status") as AppState["events"][number]["eventStatus"], createdBy: text(row, "created_by"), createdAt: text(row, "created_at") })),
    categories: ((categories.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), categoryName: text(row, "category_name"), categoryType: "any" as const, isActive: Boolean(row.is_active), displayOrder: Number(row.display_order ?? 0) })),
    currentAssistance: ((assistance.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), assistanceCategoryId: text(row, "assistance_category_id"), description: text(row, "description"), provider: text(row, "provider"), frequency: nullable(row, "frequency") as AppState["currentAssistance"][number]["frequency"], startDate: nullable(row, "start_date"), endDate: nullable(row, "end_date"), status: text(row, "status") as AppState["currentAssistance"][number]["status"], remarks: text(row, "remarks"), active: Boolean(row.active), createdAt: text(row, "created_at"), updatedAt: text(row, "updated_at") })),
    needs: ((needs.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), outreachVisitId: nullable(row, "outreach_visit_id"), assistanceCategoryId: text(row, "assistance_category_id"), description: text(row, "description"), residentRequested: text(row, "resident_requested") as AppState["needs"][number]["residentRequested"], urgency: text(row, "urgency") as AppState["needs"][number]["urgency"], followUpRequired: Boolean(row.follow_up_required), suggestedProvider: text(row, "suggested_provider"), status: text(row, "status") as AppState["needs"][number]["status"], active: Boolean(row.active), remarks: text(row, "remarks"), createdAt: text(row, "created_at"), updatedAt: text(row, "updated_at") })),
    rendered: ((rendered.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), outreachVisitId: nullable(row, "outreach_visit_id"), assistanceCategoryId: text(row, "assistance_category_id"), description: text(row, "description"), quantity: nullable(row, "quantity"), provider: text(row, "provider"), providedDate: text(row, "provided_date"), providedBy: text(row, "provided_by"), referral: text(row, "referral"), outcome: text(row, "outcome"), remarks: text(row, "remarks"), createdAt: text(row, "created_at") })),
    followUps: ((followUps.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), outreachVisitId: nullable(row, "outreach_visit_id"), assistanceNeedId: nullable(row, "assistance_need_id"), description: text(row, "description"), assistanceCategoryId: nullable(row, "assistance_category_id"), priority: text(row, "priority") as AppState["followUps"][number]["priority"], assignedTo: nullable(row, "assigned_to"), dueDate: nullable(row, "due_date"), status: text(row, "status") as AppState["followUps"][number]["status"], outcome: text(row, "outcome"), completedAt: nullable(row, "completed_at"), remarks: text(row, "remarks"), createdBy: text(row, "created_by"), createdAt: text(row, "created_at"), updatedAt: text(row, "updated_at") })),
    followUpHistory: ((history.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), followUpId: text(row, "follow_up_id"), previousStatus: nullable(row, "previous_status") as AppState["followUpHistory"][number]["previousStatus"], newStatus: text(row, "new_status") as AppState["followUpHistory"][number]["newStatus"], changedBy: text(row, "changed_by"), remarks: text(row, "remarks"), createdAt: text(row, "created_at") })),
    assignments: ((assignments.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), assignedUserId: text(row, "assigned_user_id"), assignedBy: text(row, "assigned_by"), accessScope: text(row, "access_scope") as AppState["assignments"][number]["accessScope"], validFrom: text(row, "valid_from"), validUntil: nullable(row, "valid_until"), assignmentStatus: text(row, "assignment_status") as AppState["assignments"][number]["assignmentStatus"] })),
    blockScopes: ((scopes.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), profileId: text(row, "profile_id"), blockId: text(row, "block_id"), assignedBy: text(row, "assigned_by"), createdAt: text(row, "created_at") })),
    classifications: ((classifications.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), classificationType: text(row, "classification_type") as AppState["classifications"][number]["classificationType"], classificationValue: text(row, "classification_value") as AppState["classifications"][number]["classificationValue"], recordedBy: text(row, "recorded_by"), recordedAt: text(row, "recorded_at") })),
    notices: ((notices.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), householdId: text(row, "household_id"), outreachVisitId: nullable(row, "outreach_visit_id"), noticeVersion: text(row, "notice_version"), acknowledgementStatus: text(row, "acknowledgement_status") as AppState["notices"][number]["acknowledgementStatus"], recordedBy: text(row, "recorded_by"), recordedAt: text(row, "recorded_at") })),
    audit: ((audit.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), userId: nullable(row, "user_id"), action: text(row, "action"), entityType: text(row, "entity_type"), entityId: nullable(row, "entity_id"), changedFieldNames: Array.isArray(row.changed_field_names) ? row.changed_field_names.map(String) : [], timestamp: text(row, "timestamp"), requestReference: text(row, "request_reference") })),
    invitations: ((invitations.data ?? []) as Row[]).map((row) => ({ id: text(row, "id"), email: text(row, "email"), role: text(row, "role") as Profile["role"], invitedBy: text(row, "invited_by"), status: text(row, "status") as AppState["invitations"][number]["status"], expiresAt: text(row, "expires_at"), createdAt: text(row, "created_at") })),
    idempotency: [],
    authEvents: [],
    settings,
  };
  return { session, state, environment: settings.environment };
}
