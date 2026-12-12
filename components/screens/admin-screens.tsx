"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Guard } from "@/components/shell";
import { useOutreach } from "@/components/providers/outreach-provider";
import { Button } from "@/components/ui/button";
import { controlClass, Field } from "@/components/ui/field";
import { formatDisplayDate } from "@/lib/domain/dates";
import { roleLabel } from "@/lib/domain/labels";
import { can } from "@/lib/domain/permissions";
import { downloadText, sheetsToDownload } from "@/lib/export/download";
import type { Role } from "@/lib/domain/types";

const links = [
  ["/admin/users", "Users and invitations"],
  ["/admin/blocks", "Residential blocks and units"],
  ["/admin/events", "Outreach events"],
  ["/admin/categories", "Assistance categories"],
  ["/admin/classifications", "TT, HH, and MMB"],
  ["/admin/settings", "Sign-in, thresholds, and retention"],
  ["/admin/audit", "Audit log"],
  ["/admin/export", "Export"],
  ["/admin/merge", "Merge duplicate households"],
  ["/review", "Review submissions"],
];

export function AdminHome() {
  const { session } = useOutreach();
  return (
    <Guard allow={(role) => can(role, "manageUsers")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Administration</h1>
      <div className="grid gap-3">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="min-h-14 rounded-2xl bg-white px-4 py-4 font-semibold text-navy shadow-sm">{label}</Link>
        ))}
      </div>
      {session?.passcodeTestAccount ? (
        <p className="mt-4 text-sm">You are signed in with the shared test passcode. TOTP enrolment is not required for this test account while the deployment is a test. Invited administrator accounts still follow the MFA requirement.</p>
      ) : (
        <p className="mt-4 text-sm">MFA enrolment for administrators is enforced when Supabase Auth is connected. This demo session does not collect a second factor because no authentication provider is configured.</p>
      )}
    </Guard>
  );
}

export function UsersScreen() {
  const { view, setUserRole, setUserStatus, inviteUser, acceptInvitation } = useOutreach();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("volunteer");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard allow={(actor) => can(actor, "manageUsers")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Users</h1>
      <ul className="grid gap-3">
        {view?.users?.map((user) => (
          <li key={user.id} className="rounded-2xl bg-white p-4">
            <p className="font-bold">{user.displayName}</p>
            <p className="text-sm">{user.email} · {roleLabel[user.role]} · {user.accountStatus}</p>
            <div className="mt-3 grid gap-2">
              <Field label="Role" htmlFor={`role-${user.id}`}>
                <select id={`role-${user.id}`} className={controlClass} value={user.role} onChange={async (event) => setMessage((await setUserRole(user.id, event.target.value as Role)).ok ? "Role updated." : "Role was not changed.")}>
                  <option value="volunteer">Volunteer</option>
                  <option value="coordinator">Coordinator</option>
                  <option value="administrator">PA Administrator</option>
                </select>
              </Field>
              <Button type="button" variant="outline" onClick={async () => setMessage((await setUserStatus(user.id, user.accountStatus === "active" ? "deactivated" : "active")).ok ? "Account status updated." : "Status was not changed.")}>
                {user.accountStatus === "active" ? "Deactivate" : "Activate"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <form className="mt-6 rounded-2xl bg-white p-4" onSubmit={async (event) => { event.preventDefault(); const result = await inviteUser(email, role); setMessage(result.ok ? "Invitation created. No email is sent in demo mode." : result.error); }}>
        <h2 className="text-xl font-bold">Invite a user</h2>
        <Field label="Email" htmlFor="invite-email"><input id="invite-email" className={controlClass} value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
        <Field label="Role" htmlFor="invite-role">
          <select id="invite-role" className={controlClass} value={role} onChange={(event) => setRole(event.target.value as Role)}>
            <option value="volunteer">Volunteer</option>
            <option value="coordinator">Coordinator</option>
            <option value="administrator">PA Administrator</option>
          </select>
        </Field>
        <Button type="submit">Create invitation</Button>
      </form>
      <ul className="mt-4 grid gap-2">
        {view?.invitations?.map((invitation) => (
          <li key={invitation.id} className="rounded-2xl bg-white p-4">
            <p>{invitation.email} · {invitation.role} · {invitation.status}</p>
            {invitation.status === "pending" ? <Button type="button" className="mt-2" variant="outline" onClick={async () => setMessage((await acceptInvitation(invitation.id)).ok ? "Invitation accepted in this demo session." : "Could not accept.")}>Simulate invitation acceptance (demo only)</Button> : null}
          </li>
        ))}
      </ul>
      {message ? <p className="mt-3 font-semibold" role="status">{message}</p> : null}
    </Guard>
  );
}

export function BlocksScreen() {
  const { view, saveBlock, saveUnit } = useOutreach();
  const [blockNumber, setBlockNumber] = useState("");
  const [street, setStreet] = useState("");
  const [postal, setPostal] = useState("");
  const [eligible, setEligible] = useState("");
  const [blockId, setBlockId] = useState("");
  const [unit, setUnit] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard allow={(role) => can(role, "manageConfig")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Blocks and units</h1>
      <ul className="mb-4 grid gap-2">
        {view?.blocks.map((block) => <li key={block.id} className="rounded-2xl bg-white p-3">Block {block.blockNumber} {block.streetName} · eligible units {block.totalEligibleUnits ?? "unknown"}</li>)}
      </ul>
      <form className="grid gap-2 rounded-2xl bg-white p-4" onSubmit={async (event) => { event.preventDefault(); const result = await saveBlock({ blockNumber, streetName: street, postalCode: postal, totalEligibleUnits: eligible.trim() ? Number(eligible) : null }); setMessage(result.ok ? "Block saved." : result.error); }}>
        <Field label="Block number" htmlFor="new-block"><input id="new-block" className={controlClass} value={blockNumber} onChange={(event) => setBlockNumber(event.target.value)} /></Field>
        <Field label="Street name" htmlFor="new-street"><input id="new-street" className={controlClass} value={street} onChange={(event) => setStreet(event.target.value)} /></Field>
        <Field label="Postal code" htmlFor="new-postal"><input id="new-postal" className={controlClass} value={postal} onChange={(event) => setPostal(event.target.value)} /></Field>
        <Field label="Eligible units" htmlFor="new-eligible" hint="Leave blank if the total is unknown. Coverage percentages are hidden until this is known."><input id="new-eligible" inputMode="numeric" className={controlClass} value={eligible} onChange={(event) => setEligible(event.target.value)} /></Field>
        <Button type="submit">Save block</Button>
      </form>
      <form className="mt-4 grid gap-2 rounded-2xl bg-white p-4" onSubmit={async (event) => { event.preventDefault(); const result = await saveUnit(blockId, unit); setMessage(result.ok ? "Unit saved." : result.error); }}>
        <Field label="Block" htmlFor="unit-block">
          <select id="unit-block" className={controlClass} value={blockId} onChange={(event) => setBlockId(event.target.value)}>
            <option value="">Select</option>
            {view?.blocks.map((block) => <option key={block.id} value={block.id}>Block {block.blockNumber}</option>)}
          </select>
        </Field>
        <Field label="Unit number" htmlFor="unit-number"><input id="unit-number" className={controlClass} value={unit} onChange={(event) => setUnit(event.target.value)} /></Field>
        <Button type="submit">Add unit</Button>
      </form>
      {message ? <p className="mt-3 font-semibold">{message}</p> : null}
    </Guard>
  );
}

export function EventsScreen() {
  const { view, saveEvent } = useOutreach();
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard allow={(role) => can(role, "manageConfig")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Events</h1>
      <ul className="mb-4 grid gap-2">{view?.events.map((event) => <li key={event.id} className="rounded-2xl bg-white p-3">{event.eventName} · {formatDisplayDate(event.eventDate)} · {event.eventStatus}</li>)}</ul>
      <form className="grid gap-2 rounded-2xl bg-white p-4" onSubmit={async (event) => { event.preventDefault(); const result = await saveEvent({ eventName: name, eventDate: date, eventLocation: location, eventStatus: "scheduled" }); setMessage(result.ok ? "Event saved." : result.error); }}>
        <Field label="Event name" htmlFor="event-name"><input id="event-name" className={controlClass} value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Field label="Event date" htmlFor="event-date"><input id="event-date" type="date" className={controlClass} value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        <Field label="Location" htmlFor="event-location"><input id="event-location" className={controlClass} value={location} onChange={(event) => setLocation(event.target.value)} /></Field>
        <Button type="submit">Create event</Button>
      </form>
      {message ? <p className="mt-3 font-semibold">{message}</p> : null}
    </Guard>
  );
}

export function CategoriesScreen() {
  const { view, saveCategory } = useOutreach();
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard allow={(role) => can(role, "manageConfig")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Assistance categories</h1>
      <ul className="grid gap-2">
        {view?.categories.map((category) => (
          <li key={category.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3">
            <span>{category.categoryName}</span>
            <Button type="button" size="auto" variant="outline" onClick={async () => setMessage((await saveCategory({ id: category.id, categoryName: category.categoryName, isActive: !category.isActive, displayOrder: category.displayOrder })).ok ? "Category updated." : "Not saved.")}>{category.isActive ? "Hide" : "Show"}</Button>
          </li>
        ))}
      </ul>
      <form className="mt-4 grid gap-2" onSubmit={async (event) => { event.preventDefault(); const result = await saveCategory({ categoryName: name, isActive: true, displayOrder: (view?.categories.length ?? 0) + 1 }); setMessage(result.ok ? "Category added." : result.error); }}>
        <Field label="New category" htmlFor="new-category"><input id="new-category" className={controlClass} value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Button type="submit">Add category</Button>
      </form>
      {message ? <p className="mt-3 font-semibold">{message}</p> : null}
    </Guard>
  );
}

export function ClassificationsScreen() {
  const { view, updateSettings } = useOutreach();
  const [message, setMessage] = useState<string | null>(null);
  const definitions = view?.settings.classificationDefinitions;
  return (
    <Guard allow={(role) => can(role, "manageConfig")}>
      <h1 className="mb-2 text-3xl font-bold text-navy">TT, HH, and MMB</h1>
      <p className="mb-4 text-sm">These labels are configurable. Their meanings are not assumed, and they are not treated as mutually exclusive. Allowed values remain Yes, No, Unknown, and Not applicable.</p>
      {definitions ? (
        <form className="grid gap-3" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await updateSettings({
            classificationDefinitions: {
              TT: { label: String(form.get("tt-label")), description: String(form.get("tt-description")) },
              HH: { label: String(form.get("hh-label")), description: String(form.get("hh-description")) },
              MMB: { label: String(form.get("mmb-label")), description: String(form.get("mmb-description")) },
            },
          });
          setMessage(result.ok ? "Classifications updated." : result.error);
        }}>
          {(["TT", "HH", "MMB"] as const).map((type) => (
            <fieldset key={type} className="rounded-2xl bg-white p-4">
              <Field label={`${type} label`} htmlFor={`${type}-label`}><input id={`${type}-label`} name={`${type.toLowerCase()}-label`} className={controlClass} defaultValue={definitions[type].label} /></Field>
              <Field label={`${type} description`} htmlFor={`${type}-description`}><textarea id={`${type}-description`} name={`${type.toLowerCase()}-description`} className={`${controlClass} min-h-24 py-3`} defaultValue={definitions[type].description} /></Field>
            </fieldset>
          ))}
          <Button type="submit">Save classifications</Button>
        </form>
      ) : null}
      {message ? <p className="mt-3 font-semibold">{message}</p> : null}
    </Guard>
  );
}

export function SettingsScreen() {
  const { view, updateSettings, resetFictitiousData, mode } = useOutreach();
  const [message, setMessage] = useState<string | null>(null);
  const [signInMessage, setSignInMessage] = useState<string | null>(null);
  const signInStatus = useRef<HTMLParagraphElement>(null);
  const settings = view?.settings;
  useEffect(() => {
    if (signInMessage) signInStatus.current?.scrollIntoView({ block: "nearest" });
  }, [signInMessage]);
  return (
    <Guard allow={(role) => can(role, "manageConfig")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Settings</h1>
      {settings ? (
        <form
          key={settings.allowPasscodeSignIn ? "passcode-on" : "passcode-off"}
          className="mb-4 grid gap-3 rounded-2xl bg-white p-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const result = await updateSettings({ allowPasscodeSignIn: form.get("passcode-mode") === "on" });
            setMessage(null);
            setSignInMessage(result.ok ? "Sign-in method saved." : result.error);
          }}
        >
          <h2 className="text-xl font-bold">Sign-in</h2>
          <p className="text-sm">Choose one method. Test passcode only is active in a test deployment when TEST_SIGNIN_PASSCODE is set. Email invitation only hides the passcode form. Production, and an unset TEST_SIGNIN_PASSCODE, always use Email invitation only and refuse passcode sign-in.</p>
          <fieldset className="grid gap-2 border-0 p-0">
            <legend className="sr-only">Sign-in method</legend>
            <label className="flex min-h-12 items-start gap-3 rounded-xl border border-line px-3 py-3">
              <input className="mt-1" type="radio" name="passcode-mode" value="on" defaultChecked={settings.allowPasscodeSignIn} />
              <span>
                <span className="block font-semibold">Test passcode only</span>
                <span className="block text-sm">The sign-in screen shows the shared test passcode and a role picker. The email invitation form is hidden.</span>
              </span>
            </label>
            <label className="flex min-h-12 items-start gap-3 rounded-xl border border-line px-3 py-3">
              <input className="mt-1" type="radio" name="passcode-mode" value="off" defaultChecked={!settings.allowPasscodeSignIn} />
              <span>
                <span className="block font-semibold">Email invitation only</span>
                <span className="block text-sm">The sign-in screen shows the invitation email form. The test passcode form is hidden.</span>
              </span>
            </label>
          </fieldset>
          <Button type="submit">Save sign-in method</Button>
          {signInMessage ? <p ref={signInStatus} className="font-semibold" role="status">{signInMessage}</p> : null}
          {mode === "demo" ? <p className="text-sm">In Fictitious Demo Mode this choice is kept for this browser session. The sign-in screen still shows the fictitious demo roles until Supabase is connected.</p> : null}
        </form>
      ) : null}
      {settings ? (
        <form className="grid gap-3 rounded-2xl bg-white p-4" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const result = await updateSettings({
            ageThresholds: [Number(form.get("t1")), Number(form.get("t2")), Number(form.get("t3"))],
            smallCellThreshold: Number(form.get("small")),
            retentionMonths: Number(form.get("retention")),
            archiveAfterMonths: Number(form.get("archive")),
            noticeVersion: String(form.get("notice-version")),
            noticeText: String(form.get("notice-text")),
            raceReportingEnabled: form.get("race") === "on",
            requireAdminMfa: form.get("mfa") === "on",
          });
          setSignInMessage(null);
          setMessage(result.ok ? "Settings saved." : result.error);
        }}>
          <Field label="Age threshold 1" htmlFor="t1"><input id="t1" name="t1" inputMode="numeric" className={controlClass} defaultValue={settings.ageThresholds[0]} /></Field>
          <Field label="Age threshold 2" htmlFor="t2"><input id="t2" name="t2" inputMode="numeric" className={controlClass} defaultValue={settings.ageThresholds[1]} /></Field>
          <Field label="Age threshold 3" htmlFor="t3"><input id="t3" name="t3" inputMode="numeric" className={controlClass} defaultValue={settings.ageThresholds[2]} /></Field>
          <Field label="Small-cell threshold" htmlFor="small"><input id="small" name="small" inputMode="numeric" className={controlClass} defaultValue={settings.smallCellThreshold} /></Field>
          <Field label="Retention months" htmlFor="retention"><input id="retention" name="retention" inputMode="numeric" className={controlClass} defaultValue={settings.retentionMonths} /></Field>
          <Field label="Archive after months" htmlFor="archive"><input id="archive" name="archive" inputMode="numeric" className={controlClass} defaultValue={settings.archiveAfterMonths} /></Field>
          <Field label="Notice version" htmlFor="notice-version"><input id="notice-version" name="notice-version" className={controlClass} defaultValue={settings.noticeVersion} /></Field>
          <Field label="Data collection notice" htmlFor="notice-text"><textarea id="notice-text" name="notice-text" className={`${controlClass} min-h-40 py-3`} defaultValue={settings.noticeText} /></Field>
          <label className="flex gap-3"><input type="checkbox" name="mfa" defaultChecked={settings.requireAdminMfa} /> Require administrator MFA when Supabase Auth is connected</label>
          <p className="text-sm">Invited administrator accounts follow this requirement. A test administrator who signs in with the shared test passcode is not asked to enrol TOTP while the deployment is a test. Production still rejects passcode sign-in.</p>
          <label className="flex gap-3"><input type="checkbox" name="race" defaultChecked={settings.raceReportingEnabled} /> Enable suppressed race reporting for welfare planning</label>
          <Button type="submit">Save settings</Button>
        </form>
      ) : null}
      <form className="mt-4 rounded-2xl bg-white p-4" onSubmit={async (event) => { event.preventDefault(); const phrase = String(new FormData(event.currentTarget).get("phrase") ?? ""); const result = await resetFictitiousData(phrase); setSignInMessage(null); setMessage(result.ok ? "Fictitious data restored." : result.error); }}>
        <h2 className="text-xl font-bold">Reset fictitious data</h2>
        <p className="text-sm">Type RESET FICTITIOUS DATA. This is refused when the database environment is production.</p>
        <Field label="Confirmation" htmlFor="phrase"><input id="phrase" name="phrase" className={controlClass} /></Field>
        <Button type="submit" variant="danger">Reset fictitious data</Button>
      </form>
      {mode === "demo" ? <p className="mt-3 text-sm">The test banner stays visible in demo mode even if the stored environment value changes, because Supabase is not connected.</p> : null}
      {message ? <p className="mt-3 font-semibold">{message}</p> : null}
    </Guard>
  );
}

export function AuditScreen() {
  const { view } = useOutreach();
  return (
    <Guard allow={(role) => can(role, "viewAudit")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Audit log</h1>
      <p className="mb-3 text-sm">Field names only. Passwords, tokens, and full form payloads are not stored here.</p>
      <ul className="grid gap-2">
        {view?.audit?.map((entry) => (
          <li key={entry.id} className="rounded-2xl bg-white p-3 text-sm">
            <span className="font-semibold">{formatDisplayDate(entry.timestamp)} · {entry.action}</span>
            <span className="block">{entry.entityType} {entry.entityId ?? ""}</span>
            <span className="block">Fields: {entry.changedFieldNames.join(", ") || "—"}</span>
          </li>
        ))}
      </ul>
    </Guard>
  );
}

export function ExportScreen() {
  const { buildExport } = useOutreach();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard allow={(role) => can(role, "export")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Export</h1>
      <p className="mb-4 text-sm">Exports contain confidential fictitious records in this test environment. Block and unit numbers stay text. Cells that could be spreadsheet formulas are neutralised. Volunteers cannot export.</p>
      <div className="grid gap-2">
        <Button type="button" onClick={async () => {
          const result = await buildExport();
          if (!result.ok || !result.data) { setMessage(result.ok ? "Nothing to export." : result.error); return; }
          const files = sheetsToDownload(result.data.sheets);
          downloadText("cdwf-outreach.xls", files.excel, "application/vnd.ms-excel");
          setMessage(`Excel workbook downloaded. ${result.data.sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0)} records logged in the audit trail.`);
        }}>Download Excel workbook</Button>
        <Button type="button" variant="outline" onClick={async () => {
          const result = await buildExport();
          if (!result.ok || !result.data) { setMessage(result.ok ? "Nothing to export." : result.error); return; }
          const files = sheetsToDownload(result.data.sheets);
          downloadText("household-master.csv", files.csvFiles[0]?.text ?? "", "text/csv");
          setMessage("Household master CSV downloaded. Use the Excel workbook for all seven worksheets.");
        }}>Download household CSV</Button>
      </div>
      {message ? <p className="mt-3 font-semibold" role="status">{message}</p> : null}
    </Guard>
  );
}

export function MergeScreen() {
  const { view, mergeHouseholds } = useOutreach();
  const [target, setTarget] = useState("");
  const [source, setSource] = useState("");
  const [phrase, setPhrase] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Guard allow={(role) => can(role, "merge")}>
      <h1 className="mb-4 text-3xl font-bold text-navy">Merge households</h1>
      <p className="mb-3 text-sm">Visits move to the kept record. The other record is archived. Same-address households are not merged automatically when occupants change.</p>
      <Field label="Keep" htmlFor="merge-target">
        <select id="merge-target" className={controlClass} value={target} onChange={(event) => setTarget(event.target.value)}>
          <option value="">Select</option>
          {view?.households.map((item) => <option key={item.household.id} value={item.household.id}>{item.household.householdReference} · {item.unitNumber}</option>)}
        </select>
      </Field>
      <Field label="Archive" htmlFor="merge-source">
        <select id="merge-source" className={controlClass} value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="">Select</option>
          {view?.households.map((item) => <option key={item.household.id} value={item.household.id}>{item.household.householdReference} · {item.unitNumber}</option>)}
        </select>
      </Field>
      <Field label="Type MERGE" htmlFor="merge-phrase"><input id="merge-phrase" className={controlClass} value={phrase} onChange={(event) => setPhrase(event.target.value)} /></Field>
      <Button type="button" variant="danger" onClick={async () => {
        if (phrase !== "MERGE") { setMessage("Type MERGE to confirm."); return; }
        const result = await mergeHouseholds(target, source);
        setMessage(result.ok ? "Households merged. Historical visits were kept." : result.error);
      }}>Merge records</Button>
      {message ? <p className="mt-3 font-semibold">{message}</p> : null}
    </Guard>
  );
}
