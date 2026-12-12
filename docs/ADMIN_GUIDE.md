# Administrator and coordinator guide

Coordinators work inside assigned blocks. Administrators can use every authorised record in the connected database. In the demo, Alicia Admin sees the fictitious dataset and Calvin Coordinator sees Fictitious Crescent blocks 101 and 102.

## Review

**Review submissions** lists profiles waiting for a decision. Verify applies the submission to the household master and keeps earlier visits. Reject does not overwrite a verified master. A quick visit with no response never clears a profile.

## Follow-ups

The follow-up lists are Outstanding, Overdue, Due this week, and Completed. Status changes are kept in history. Urgent items are for a person to review. They are not an eligibility decision.

## Search and coverage

Search is limited to households your account may see. Results are cards on a phone and a table on a wide screen.

The coverage dashboard colours a unit only together with a text label:

- Green: Resident contacted
- Amber: Follow-up required
- Grey: Not visited
- Red: No response or unsuccessful visit

A coverage percentage is shown only when the block has a known number of eligible units. The count of registered households is not used as that denominator.

## Reports and export

Demographic charts hide groups smaller than the configured threshold (initially 5). Race reporting is off until an administrator enables it, and it is still suppressed. Race is not used to rank needs.

Only administrators can export. The workbook has seven worksheets: Household Master, Household Members, Outreach History, Current Assistance, Additional Assistance Required, Assistance Rendered, and Follow-ups. Block and unit numbers stay text. Values that could start a spreadsheet formula are prefixed. Each export is written to the audit log with the record count, not the file contents.

Volunteers have no export action, and the export API refuses them.

## Configuration

Administrators can manage users, invitations, blocks, units, events, assistance categories, the TT / HH / MMB labels, age thresholds, the data-collection notice, retention numbers, and fictitious-data reset.

Administration → Settings chooses one sign-in method: **Test passcode only**, or **Email invitation only**. Test passcode only is shown on the sign-in page in a test deployment that has `TEST_SIGNIN_PASSCODE` set on the server. Email invitation only hides that form. The change is written to the audit log. Production, and an unset `TEST_SIGNIN_PASSCODE`, always use Email invitation only and reject passcode sign-in.

TT, HH, and MMB do not have confirmed definitions. The defaults say so. They are not treated as mutually exclusive. Allowed answers remain Yes, No, Unknown, and Not applicable.

Resetting fictitious data asks you to type `RESET FICTITIOUS DATA`. The database function refuses this when the environment is production or reset is disabled.

## Audit

The audit log stores the action, record type, record id, and field names. It does not store passwords, tokens, or the full form.
