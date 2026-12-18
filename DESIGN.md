# apibldr Design System

## Intent

Developers create API contracts through visual forms and editable source, then
export portable specifications. Preserve imported fields and unfinished drafts.
The interface is an expert tool: dense, neutral, and quiet, so the contract the
user is writing is the loudest thing on screen. Use the local
`public/apibldr-logo.png` brand asset (rendered black in light mode).

## Components

The UI is built from [shadcn/ui](https://ui.shadcn.com) components (Radix
primitives styled with Tailwind CSS v4), copied into `src/components/ui/` and
customized:

- Controls are 32px high (`h-8`), small buttons 28px, icon buttons 32px. Touch
  screens (`pointer: coarse`) raise every control to 44px.
- No control shadows. Focus uses the shadcn 3px ring in the accent color.
- Selects stay native (`NativeSelect`) and checkboxes and radios stay native, so
  keyboard, autofill, and test semantics match the platform.

`src/components/form.tsx` holds the layout kit every editor uses: `PageTitle`
and `PageHeader` (title with the page's primary action on the right), `Section`
(titled group separated by a rule), `Field` (label above control, hint or error
below; a trailing "(optional)" is rendered muted), `FieldGrid` (two columns from
`md`), `Actions`, `Disclosure`, `ItemList`, `Notice`, and `Method`.
`Disclosure` wraps native `<details>` in two variants: `section` rows share the
content edge with no indent, and `item` cards hold one entry of a list (tag,
server, parameter, message) with its remove action as an icon button in the card
header. Nested disclosures never indent further. Prefer these and the `ui/`
components over one-off Tailwind; add new shared patterns there rather than
repeating class strings. Do not add hand-written CSS beyond the token layer in
`src/index.css`.

## Layout

```text
ApiBldr | Petstore API  OpenAPI 3.1.0     New API  Examples | ☀ ☾ ▭  GitHub  ?  ⤢
[≡] Designer  Graph  Source  Validation            Saved ↶ ↷ | Import  Export ▾
----------------------------------------------------------------------------------
General | Paths | Components  | Details
Details                       | Title                         Version
Security                      | Description
Documentation                 | › More details  Terms of service, logo
Servers                    1  | 19 operations                    Add operation
Tags                       3  |
----------------------------------------------------------------------------------
Action feedback                                                          v2.1.1
```

The first row names the open API and holds document and app actions. The second
row switches views and holds history, Import, and Export. Designer, Graph,
Source, and Validation are separate views; Graph and Source use the full width.
The Designer sidebar is 256px (288px from `lg`) on the `sidebar` surface; its
entries are 32px rows with a trailing neutral count. Editor and Checks
content is centered and capped at `max-w-3xl`; the component workspace is
capped at `max-w-6xl` with a 16rem guidance column from `xl`. Destructive page
actions (Remove operation, Remove channel) sit in the page header, quiet until
hovered. At 768px and wider the header rows stay
fixed while the sidebar and content scroll independently. Below 768px the
title moves to its own line, view tabs and Import/Export become icon-only, the
theme follows the system, the sidebar sits above the content with a bounded
height, and fields stack.

## Type, color, and spacing

- Geist Variable for interface text; Geist Mono for source, paths, versions, and
  status codes. Body 14px; hints 13px; page titles 18px/600; section titles
  14px/600.
- Neutral zinc surfaces with a single blue accent (`--primary`) for the primary
  action, focus, and selection. Success, warning, and destructive colors are
  reserved for state. All values live as OKLCH tokens in `src/index.css`, for
  light and `[data-theme='dark']`.
- Spacing follows the Tailwind 4px scale: 6px label-to-control, 16px between
  fields, 24px between sections, 32px editor padding (16px on narrow screens).
  One-pixel borders, 6–8px radii. No gradients or decorative shadows; menus and
  dialogs keep the shadcn popover shadow.
- Export is the filled primary action, except where an unapplied source draft
  makes Apply source primary. Import is outlined; New API, Examples, theme,
  history, and utilities are ghost buttons. HTTP methods use text labels and
  color; status never relies on color alone.

## Interaction and state rules

Light/Dark/System is always available. Persist the preference; System follows
live OS changes. Theme both forms and CodeMirror. Explicit labels, visible focus,
and native controls support keyboard access.

Import shows pending/error/success and retains the current API on failure. Empty
and filtered operation lists explain the next action. Invalid source stays
editable and blocks conflicting visual changes/export until applied or undone.
Autosave failures offer retry and recovery. Undo restores replacements and
removals. Distinguish basic authoring checks from on-demand specification schema
checks; report unchecked external references. If CodeMirror fails to load,
retain source in an editable plain-text fallback.

Labels sit above fields. Title/version and summary/operation ID share a row on
wide screens and stack on narrow screens. Additional metadata is behind a
disclosure; reveal it initially if it already contains values.

## Autocomplete

Source suggestions follow the current OpenAPI or AsyncAPI context and reuse the
popover and accent tokens. Show the keyboard shortcut next to the editor. Enter
accepts and Escape dismisses; suggestions never apply the draft or export it.
Avoid suggestions inside comments or prose. Form fields use native datalists
with visible labels and retain free-text entry. Generate operation IDs from
method/path while avoiding existing IDs. Exclude response codes already present;
offer descriptions without changing the user's text.

## Restraint and copy

Every visual element must orient the user, show state, or rank actions. The
header names the open API and the view tabs name the view, so pages do not
repeat them in breadcrumbs or eyebrow labels. Do not add icons, pills, or cards
for decoration.

Write short, literal copy. Headings are nouns (Details, Security, Checks). Do
not restate a heading in a sentence beneath it, repeat a button's label in a
hint, or describe where data is stored or how the app is built. Keep hints that
explain specification semantics the user would otherwise get wrong, such as
security requirement OR/AND rules or AsyncAPI 2 publish/subscribe direction.
Show status only when it is exceptional: check issues, unapplied source, failed
saves. A healthy state needs no badge.

## Graph and document transfer

Graph uses the full content width with a dotted canvas and a details column.
Keep the traversed API/path/channel nodes connected on the canvas while
expanding the selected node’s connections (six per page). Use breadcrumbs for
context and local filtering for larger definitions. Restore filters, pagination,
and pan position when returning to an earlier level. Animate node movement and
new connections over 280ms, with smooth panning to the active level; disable
animation and smooth scrolling for reduced-motion preferences. Nodes are
keyboard-accessible buttons, with explicit text identifying type and selection.
Keep pan/zoom within the canvas. Stack details below the canvas on narrow
screens. Open in Designer moves focus to the editor and retains the graph
location.

Import, Examples, and New API use the shadcn dialog. Import offers File/URL
choices, explicit labels, progress, inline errors, and cancellation, and keeps
the current document until import succeeds. Export is a dropdown menu offering
JSON or YAML without changing the Source format. Examples explain replacement
and Undo before loading; each choice is a bordered card with a native radio, and
the whole card is the click target.
