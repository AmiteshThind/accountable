# Spec: Deliveries

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

A won deal is delivered as a project. Its delivery has a project manager and a history of delivery updates, each naming the stage of the work reached, the percentage completed and the date it was reported. "Delivery stage" here means a stage of the project's work (Planning, Design and so on), not a deal's pipeline stage (REC-04).

## Decisions

21\. **A delivery starts when a project manager is assigned.** A won deal has no delivery record until someone assigns a project manager; until then it shows as Not started. So a delivery always has a project manager, there's nothing to backfill for deals won before this change, and "added by" on a delivery is the person who assigned its first project manager. A won deal that leaves Won before anyone assigned a project manager has nothing to track, so it drops out of Deliveries.

22\. **Delivery status is worked out, never stored.** It follows from the project manager and the active updates (RULE-18) each time it's shown, so editing or deactivating an update can't leave a stale status behind, and nobody sets it by hand.

23\. **A delivery is active when its deal is active.** It has no Deactivate or Reactivate of its own. Deactivating the deal, on its own or with its organization (RULE-11), hides the delivery and its updates; reactivating the deal brings them back as they were. While the deal is inactive, its delivery and updates can't be changed. A wrong update is fixed by editing it or making that update inactive.

24\. **Delivery stage names are one shared list that grows.** It starts with Planning, Design, Build, Test and Handover. A name typed that isn't on the list is added for everyone. Names match ignoring case and spaces at either end, so "build " picks Build rather than adding a second one. Renaming or removing a name isn't in the product yet.

## Records

**REC-08 Delivery**

One per deal at most. It has `id`, `created_at`, `updated_at`, `created_by` and `updated_by` (REC-01), but no `is_active` (decision 23).

| Field | Type | Required |
|---|---|---|
| deal_id | deal, one delivery per deal | yes |
| project_manager | text, a person's name, not a user | yes |

Only the current project manager is kept. Changing it sets `updated_by`; earlier names aren't kept.

**REC-09 Delivery update**

Has every field of REC-01, `is_active` included.

| Field | Type | Required |
|---|---|---|
| delivery_id | delivery | yes |
| delivery_stage_id | delivery stage | yes |
| percent_complete | whole percent, 0 to 100 | yes |
| reported_on | date, not after today | yes (default today) |

**REC-10 Delivery stage**

| Field | Type | Required |
|---|---|---|
| name | text, not blank, unique ignoring case | yes |

It also has `id`, `created_at` and `created_by`. The five starting names are added by the "Sample data" user (REC-07).

## Rules

- **RULE-17** **Which deals have a delivery row:** every active Won deal, plus every active deal that has a delivery whatever its stage (RULE-23). A Won deal without a delivery shows as Not started.
- **RULE-18** **Delivery status**, worked out from the delivery and its active updates (decision 22):
  - **Not started:** the deal has no delivery (no project manager yet).
  - **Started:** a project manager, and no active updates.
  - **Work in progress:** at least one active update, and the latest is under 100%.
  - **Completed:** the latest active update is at 100%.
- **RULE-19** **Update order:** a delivery's active updates are ordered by `reported_on`, and by when they were added when two share a date. The latest update is the last in that order.
- **RULE-20** **Percentage never goes down:** in that order, each active update's percentage is at least the one before it and at most the one after it. This holds when adding, editing and reactivating an update. A save that breaks it is refused with the error next to the field: "Must be at least 40%, the update before it." or "Can't be more than 70%, the update after it."
- **RULE-21** **Date reported** can't be after today: "Can't be in the future."
- **RULE-22** **An update needs a project manager:** updates can only be added to a delivery, so a Not started deal has to get a project manager first.
- **RULE-23** **The deal leaves Won:** a deal with a delivery keeps it, project manager and updates included, and keeps showing in Deliveries with its current deal stage beside the name (DLV-03). Its delivery can still be changed. Winning the deal again changes nothing.
- **RULE-24** **Reactivating an update** that would break RULE-20 against the active updates around it is refused: "Can't reactivate: 60% is more than the update after it (50%). Edit the updates around it first."
- **RULE-25** **Who:** assigning the first project manager sets the delivery's `created_by` and `updated_by`; changing it sets `updated_by` (RULE-16). Updates follow RULE-16 like any other record. Adding or editing an update doesn't change the delivery's `updated_by`.
- **RULE-26** **No timeline entries:** assigning or changing a project manager, and adding, editing or deactivating an update, write no activity. They don't show on the deal's or contact's timeline, or in the dashboard's recent activity.

## Screen

**Deliveries** (`/deliveries`)
- **DLV-01** Table with one row per deal from RULE-17: deal name, status, project manager, delivery stage, percentage completed and date reported. The last three come from the latest active update (RULE-19) and are empty when there's none; a Not started row also has an empty project manager.
- **DLV-02** Status shows as a pill (COL-08). Sorting by status goes in progress order (Not started, Started, Work in progress, Completed), not alphabetically. The table starts sorted that way, then by deal name, so deals waiting for a project manager come first.
- **DLV-03** A deal that isn't Won shows its current stage beside its name in `ink-muted` small print, for example "Now in Negotiation".
- **DLV-04** The search box (TBL-01) matches deal name, status, project manager, delivery stage, percentage completed and date reported, as shown in the table: "Raj", "progress", "Build", "75" and "Dec 3" all find their rows.
- **DLV-05** No "New" button: a delivery comes from a won deal. Each row's menu has "Assign project manager" (Not started) or "Change project manager", and "Add update" when the row has a project manager. No Deactivate (decision 23).
- **DLV-06** "Show inactive" (TBL-04) adds the deliveries of inactive deals, as inactive rows (STATE-04) without a Reactivate action; the deal is reactivated from its own page.
- **DLV-07** With no rows, the empty state reads "No won deals to deliver yet", with no button.
- **DLV-08** Detail page (`/deliveries/:dealId`, one per deal), laid out as LAY-09:
  - The header: deal name, status pill, project manager (or "No project manager yet"), and the actions "Assign project manager" or "Change project manager", and "Add update". Once a project manager is assigned, who added the delivery and who last changed it (AUTH-10).
  - Details: links to the deal, its organization and main contact, and the deal's stage, value and close date.
  - Updates: every active update, latest first (RULE-19), each with its delivery stage, percentage, date reported and who added it, plus who last changed it if anyone has (AUTH-11). Each has Edit and Deactivate, and a "Show inactive" toggle shows inactive updates with Reactivate.
  - Before a project manager is assigned, "Add update" is disabled and the updates panel reads "Assign a project manager to add updates."
- **DLV-09** The project manager dialog has one required field, "Project manager", and saves with "Project manager saved". Once assigned, it can be changed but not emptied.
- **DLV-10** The update dialog has "Stage", "Percentage completed" and "Date reported" (today by default), all required. "Stage" lists the delivery stage names and takes typing: it filters the list as you type, and a name that isn't there shows as "Add 'Data migration'", which adds it to the list when the update saves (decision 24). It works by keyboard (NFR-03). Saving shows "Update saved".
