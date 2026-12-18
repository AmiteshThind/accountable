# Intent: track delivery of won deals

## Problem

Accountable currently tracks deals only up to closing. It has no way to track a signed deal's delivery, so the user can't tell their contacts how delivery of a won deal is going.

## Proposed outcome

Track the delivery of each won deal: its project manager, its status and a history of stage updates.

### Delivery

- Every won deal has a delivery. It shows the deal name, project status and project manager. Only the current project manager and status are shown; earlier values aren't kept.
- The project manager is a free-text name. The PM doesn't have to be a user of Accountable. It can be changed at any time, by anyone.
- Status is set by the app, not by hand:
  - **Not started**: the deal is won and has no project manager yet. A new won deal has no delivery details.
  - **Started**: a project manager is assigned and there are no updates yet.
  - **Work in progress**: at least one update, and the latest is under 100%.
  - **Completed**: the latest update is at 100%.

### Delivery updates

- As each stage of the work is done, someone adds an update with a stage name, percentage completed and date reported. Each update is saved as its own record.
- Stage name: chosen from a list that starts as Planning, Design, Build, Test, Handover. Anyone can type a new stage name, and it's added to the list for everyone.
- Percentage: a whole number from 0 to 100. It can't go down: an update's percentage is at least the one before it.
- Date reported: defaults to today. It can be changed, but not to a date in the future.
- An update can only be added once a project manager is assigned.
- An update can be edited after it's saved. The same rules apply, so the percentage stays between the update before it and the update after it.

### Deliveries tab

- A new Deliveries tab sits next to Deals.
- Its table has one row per won deal: deal name, project status, project manager, and the latest update's stage name, percentage completed and date reported. A deal with no updates shows those three empty.
- Clicking a row opens the deal's delivery page, with the project manager, the status and every update in date order.
- The table's search box finds deliveries by project manager, status, stage name, percentage completed and date reported. Deliveries are not added to the top bar's global search.

### When the deal changes

- If the deal is moved out of Won, its delivery keeps showing in the Deliveries tab, marked with the deal's current stage. Its project manager and updates are kept.
- If the deal is made inactive, its delivery is hidden like any other inactive record, and shows under "Show inactive". Reactivating the deal brings it back as it was.

### Sample data

The sample data includes deliveries for some of the won deals: some Not started, some Started, some Work in progress and a couple Completed.

## Constraints

- Any user can update a delivery and its project manager.
- Like the other data, deliveries live in Postgres on Supabase.

## Not in this change

- Roles and permissions: everyone can do everything.
- Timeline entries for delivery changes: changing the project manager or adding an update doesn't appear on the deal's or contact's timeline.
- Deliveries in the top bar's global search.
- A history of earlier project managers or statuses.

## Success criteria

1. `npm run check` passes and never touches Supabase, with or without the settings in `.env`.
2. Every delivery and delivery update shows who added it.
3. The Deliveries tab's search box finds deliveries by project manager, status, stage name, percentage completed and date reported.
