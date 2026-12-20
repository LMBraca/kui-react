# modules/domains/crm

CRM domain: the memory of people and companies. Records with an owner, tags and key facts; the timeline of activities
and of events other plugins write; leads and deals in pipelines; tasks and their due dates; merging duplicates;
segments; the consent ledger; service cases; the report cards; and the partner portal's "My customers". Generic: no
product, site or company name; every text comes in through `messages` (and `kindLabels`, `operatorLabels`) with English
defaults. These are admin screens: kui-wordpress-saas `kui-crm` ports them to WordPress admin pages and mirrors the
markup, the `crm-*` root classes and the `data-part` / `data-*` hooks.

## Subdirectories

```
record/      RecordHeader
activity/    ActivityTimeline, ActivityComposer, TaskList, DueCalendar, activityKinds (icon, tone, label per kind)
pipeline/    PipelineBoard, DealCard, pipeline.ts (stage totals, weighted forecast, rotting)
lead/        LeadCard, leadSla
merge/       MergeDialog, merge.ts (default choice, preview, conflicts)
segment/     SegmentBuilder, segment.ts (operators per field type, validate, describe, match)
consent/     ConsentList, consent.ts (latest row per channel and purpose)
case/        CaseThread
dashboard/   CrmDashboard
partner/     PartnerCustomerList
format.ts    text, date, money (per currency, never summed across currencies), due state and hours helpers
types.ts     Zod schemas and types
```

## Rules the parts keep

- **Lists are the kui `DataTable`** (search, sortable columns, paging, filters for the categorical fields): TaskList,
  the consent ledger, PartnerCustomerList. Boards and timelines use their own kui parts (KanbanBoard, Timeline,
  ChatThread, Calendar).
- **Every confirmation is the kui `ConfirmDialog`**: deleting a task, the lost reason on the board, the irreversible
  merge (with an acknowledgement), a staff consent entry (with the required "how"), a partner removing a customer.
- **Editors save on their button only**: ActivityComposer (Save note, Send e-mail …), SegmentBuilder (Save segment /
  Discard changes), CaseThread (Send reply, Apply for the status). No autosave.
- **No tab rows**: the composer's kinds and the case's reply / internal note are segmented controls (`ButtonGroup`).
- **Times are judged against the server's `now`** (prop), never the browser clock: due states, lead and case SLAs,
  deal protection.
- **Logical CSS properties** (`ms-`, `ps-`, `start-`, `text-start`) so the parts read right in RTL; theme tokens only.

## Partner scope (owner RD-13 … RD-16)

A partner (distributor) sees only the records it added: the server scopes the data, and `PartnerCustomerList` takes
partner-scoped `PartnerCustomer` rows that carry no staff field (owner, notes, other partners). A partner's "Remove from
my list" hides the record for that partner only; staff still see it, and `RecordHeader` shows "Removed by <partner>"
from `record.removedByPartner` (pass `removedBadge={null}` on any partner view).

## Pipeline moves

`PipelineBoard` moves a deal by drag or by Alt + Left / Right (announced). The board moves the card at once and calls
`onDealMove(deal, toStageId, index, { lostReason? })`; returning or resolving `false`, or throwing, puts it back. A move
into a `lost` stage asks for the reason first; cancelling puts the deal back without calling the host.

## Parity

React-only by design, no kui-ejs or KUInative counterpart. The WordPress admin (kui-wordpress-saas `kui-crm`, plan
`docs/plans/kui-crm.md` there) ports it; keep the statuses, the segment operators and the consent rule in step with its
pure PHP classes.

See [/AGENTS.md](../../../AGENTS.md).
