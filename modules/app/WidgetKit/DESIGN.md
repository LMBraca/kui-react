# WidgetKit view design

One look for all 25 widget types. Every view builds from `views/ui.tsx`; a view never invents its own
font size, colour, spacing or chip. Settings may override a part (a font, a colour), never the system.

## Roles

| Role | Primitive | Default look |
|---|---|---|
| Main number | `Metric size="xl"` | semibold, tabular, tight tracking, `--text-primary`; auto-scales to the card (`clamp(1.5rem, min(14cqi, 36cqb), 3rem)`) |
| Secondary number | `Metric size="lg" \| "md"` | 1.5rem / 1.125rem, same weight |
| Unit | inside `Metric` | 0.5em, medium, `--text-secondary`, 0.25em gap |
| Label (what the number is) | `MetricLabel` | 12px medium `--text-secondary`, one line, truncates |
| Meta (time, "of 100K", captions) | `Meta` | 11px `--text-secondary` at 80% |
| Change | `Delta` | 12px medium chip: ▲/▼ + text, good = `--success`, bad = `--error`, neutral = `--text-secondary`, tinted background 12% |
| Icon | `IconTile` | 36px rounded-lg tile, tint 14% of its colour, icon 18px |
| Status | `Pill` | 12px medium, dot or icon, tint 14% of its colour |
| List row | `Row` | 36px min, divider `--border`, label left (13px secondary), value right (13px primary, tabular) |
| Section gap | — | 8px inside a block, 12px between blocks |

## Layout rules

- Single-value widgets (stat, sparkline, progress, gauge, state): label top-left, icon top-right, number below,
  meta/change under the number. Same order everywhere; layouts only move these parts, never restyle them.
- Charts fill the body. Axis text 11px `--text-secondary`; grid lines `--border` dashed; no axis line except
  the baseline; legend 12px with 8px dots, below the plot by default; values on round ticks.
- Lists (table, feed, attributes, links) share `Row`; tables use 36px rows (compact 28px).
- Controls are 36px high, `--primary` by default, disabled at 50% with the reason in a tooltip.
- Colours from settings go through `cssColor`; tones are theme tokens so light and dark both work.
- Empty and unconfigured states are the card's job (`WidgetCard`), never a view's.
- A view whose content has a height of its own (values, attributes, states, progress, controls: `fit` on the kind) is
  never cut off in a fixed-height cell: when it overflows the body at full size, the card draws all of it scaled down to
  fit (`FitBox`, not under 60%, then the body scrolls). Whether it fits is read from the real layout, so a part that
  flexes (a dial, a vertical slider) is never measured at its largest and content that fits is never scaled. Every
  centred or end-aligned column of such a view uses `safe` alignment, so content taller than its box runs downwards,
  never up over the label. A template still gives such a card at least its
  kind's `defaultH`: the fit is the floor for the sizes people choose, not a licence for two-row value cards.
- A caption over the content (a value's, a state's, a progress bar's or a control's label, typed or taken from the
  source) is not drawn when it only repeats the card's title shown in the header (`captionOf`); with the title hidden it
  stays.
- Every text a view draws comes from `useKitMessages()` (the host's language), never a literal in the view.
- On a board the grid cell is placed from lg up only (`--wk-gc` / `--wk-gr`); below lg cells stack in y, x
  order, and a card's hide / order settings act on the cell (`cardCellResponsive`). In edit mode nothing
  is hidden (cell or card), so a hidden card keeps its edit buttons and the setting can be undone.
- A gesture the host wires (README "Host gestures") changes the look only while it is wired, and then the same way
  everywhere: a clickable mark is a button with a pointer cursor and the focus stroke (`--border-focus`); a
  selection band is the primary colour at 12% between two 1px primary edges; a focusable plot takes the 2px focus
  ring. Without the prop a chart stays one picture (`role="img"`).
- Things from data (a scene's `things` table) look exactly like authored symbols on a board; only the editor marks
  them, as a locked layer: a veil of `--surface-base` at 50% with a dotted `--text-secondary` outline over each, the
  focus stroke dashed around the one the inspector shows, never a handle or a keyboard stop. A drawing the diagram
  cannot draw (an unknown or locked symbol key) is the placeholder: a dashed `--text-secondary` box on
  `--surface-sunken` with a question mark, the size of a symbol box.

## Naming a setting

One vocabulary across the kinds (next-boilerplate widget settings audit W1–W5, 2026-12-18; `tests/settings-naming.test.ts` keeps it):

- **Stored keys are never renamed to tidy them.** A rename migrates every board in three kits and two next-boilerplate copies for a
  cosmetic gain. The keys that are a different control in different kinds today (`background`, `columns`, `legend`, `pointSize`,
  `scale`, `ticks`, `zoom`) and the legacy synonyms (`roundedCaps`, `openExternalInNewTab`, `thing*Column`, `tickMarks`, `showRange`,
  `barRadius`, `borderRadius`, `animation`) stay where they are; the test lets the lists shrink, never grow.
- **A new template uses the preferred key:** `roundedEnds`, `openInNewTab`, `things*Column`, `ticks`, `showMinMax`, `radius`,
  `animate`; and a new key means one control everywhere.
- **One idea, one label.** `showValue` is "Show the value" (the state card's own "Show the raw value", the set point's "Show the
  current value"); `showMinMax` "Show minimum and maximum"; `valueLabelFont` / `valueLabelColor` "Value label font / colour"; a
  scale's ends "Minimum" / "Maximum" inside their group; a tooltip heading switch "Show … as the heading".
- **The shared group ids have one title and one tab:** `axis` "Axes", `value` "Value", `colour` "Colours", `cells`, `description`,
  `lines` on Display. Animation is the `motion` group "Animation" on Display; a kind's own group on the Behaviour tab never takes the
  card's title "Behaviour" (the tab shows one form per template, so two "Behaviour" headings would stand one above the other).
- **A kind's setting that shares a card setting's name says where it acts** ("Background behind the picture", "Button colour",
  "Show "Updated … ago" beside the value"): the card's one draws the frame, the kind's one the content, and both apply.
- **A number that is a value in the data's own unit has no bounds** (axis and scale ends, a control's range); its description says
  so and the template's `minBelowMax` rule keeps the ends in order.
