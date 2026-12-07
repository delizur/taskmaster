# Taskmaster design spec

> **Status: approved direction, not built yet.** Don't restyle the app from this file until
> the user says it's time. The backend comes first. Until then this file is only updated,
> never implemented. When implementation starts, work through "Implementation notes" at the
> end.

This file is the single source of truth for how Taskmaster looks. Mockups are reviewed and
approved before anything is added here. A section marked **Not designed yet** has no approved
look: keep the current style there and don't invent one.

## The idea

Taskmaster looks like **sticky notes on a pad of lined paper**. Each task is a sticky note,
urgency shows on a strip of colored tape stuck to the note, and finishing a task stamps it
"DONE" like a rubber stamp. The user picks the color of their sticky notes (the **theme**).

Three rules keep it usable:

1. **Theme color and urgency color never mix.** The theme decides the color of the notes.
   Urgency is shown only by the tape and its label. An overdue task on a yellow theme is a
   yellow note with red "OVERDUE" tape, not a red note.
2. **Handwriting is for headings and names only.** Page titles, task names, tab names, list
   items and big buttons use the handwritten font. Details such as due dates, step counts,
   hints, form fields and labels use the clean font, so they stay easy to read.
3. **Color is never the only signal.** Tape always carries its label, and the stamp always
   says DONE.

## Foundations

### Paper (page background)

Off-white paper with faint blue ruled lines every 32px and a red margin line near the left
edge. Draw it in CSS, not an image, so it stays sharp at any size.

```css
background-color: var(--paper);
background-image:
  linear-gradient(90deg, transparent 15px, var(--paper-margin) 15px, var(--paper-margin) 17px, transparent 17px),
  linear-gradient(180deg, transparent calc(100% - 1px), var(--paper-rule) calc(100% - 1px));
background-size: 100% 100%, 100% 32px;
background-repeat: no-repeat, repeat-y;
```

- **Don't draw the rules with `repeating-linear-gradient`.** With 1px hard stops, browsers
  drop some lines at non-integer zoom or display scaling (e.g. Windows at 125%): a line
  vanished in the calendar mockup this way. Draw one rule at the bottom of a tile that is one
  line tall and repeat the tile, as above.

- On phones the margin line sits at 16px and content starts at 32px from the left. On wider
  screens put the margin line 16px to the left of the content column.
- The background should stay put while content scrolls over it (`background-attachment: fixed`
  on the page, or an equivalent).

### Fonts

| Role | Font | Used for |
| --- | --- | --- |
| Handwritten | **Caveat** 600/700 | Page titles (42px), task names (26px), tab names (22px), list items (24–25px), steps (22px), big "sticker" buttons |
| Clean | **Inter** 400/500/600/700 | Everything else: meta lines (12.5px), labels, hints, form fields, tape labels, nav labels |

- Self-host both fonts (e.g. the `@fontsource/caveat` and `@fontsource/inter` packages) rather
  than loading from Google Fonts, so they work offline once the app is installable (Stage 6).
- Caveat looks smaller than Inter at the same size. Don't set it below 20px.

### Colors: neutrals (the same in every theme)

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#FFFDF7` | Page background |
| `--paper-rule` | `rgb(59 130 246 / 0.18)` | Ruled lines |
| `--paper-margin` | `rgb(239 68 68 / 0.35)` | Margin line |
| `--text` | `#1C1917` | Main text, outlines, sticker-button borders and their hard shadow |
| `--text-on-note` | `#292524` | Meta text on notes |
| `--text-muted` | `#57534E` | Secondary text on paper (dates, hints) |
| `--line-soft` | `#E7E5E4` | Dividers on paper, top bar bottom border |
| `--line-dashed` | `#A8A29E` | Dashed divider under the category tabs |
| `--danger` | `#B91C1C` | Delete, error text |
| `--card` | `#FFFFFF` | Index cards ("Probably time again"), inactive tabs, chips |

### Colors: themes

Each theme has three colors:

- **note**: the sticky note itself, and anything "selected" (active tab, active nav item,
  sticker buttons).
- **fold**: the folded corner, a darker shade of the note.
- **ink**: the theme's dark accent. Used for the check circle, the DONE stamp, the "master"
  half of the wordmark and links on paper.

| Theme | note | fold | ink |
| --- | --- | --- | --- |
| Neon yellow (default) | `#FDE047` | `#EAB308` | `#854D0E` |
| Mint green | `#86EFAC` | `#22C55E` | `#166534` |
| Sky blue | `#7DD3FC` | `#0EA5E9` | `#075985` |
| Hot pink | `#F9A8D4` | `#EC4899` | `#9D174D` |
| Tangerine | `#FDBA74` | `#F97316` | `#9A3412` |
| Lavender | `#C4B5FD` | `#8B5CF6` | `#5B21B6` |

Contrast (checked):
- `--text` on every note color is at least 9.5:1, and `--text-on-note` is at least 8.2:1.
- **ink** on paper is at least 6.7:1, so it's fine for links and small text on paper.
- **ink** on its own note is 4.3–5.2:1. On notes, use ink only for graphics (the check
  circle, the stamp) or text 18px and larger. Small text on notes is always `--text` or
  `--text-on-note`.

### Colors: urgency tape

These replace how `--color-urgency-*` is shown today (the colored left border and the badge
dot). They stay the same in every theme. Tape text is always `--text`, and every tape color
gives it at least 6.3:1.

| Urgency (existing class) | Tape label | Tape color |
| --- | --- | --- |
| red | OVERDUE | `#F87171` |
| orange | DUE SOON | `#FB923C` |
| yellow | COMING UP | `#FACC15` |
| green | ON TRACK | `#4ADE80` |
| noDueDate | NO DUE DATE | `#D6D3D1` |
| completed | DONE TODAY | `#E7E5E4` |

On the yellow theme, "Coming up" tape is close to the note color. The label carries the
meaning there. If it needs more separation later, add a darker edge to the tape; don't
change the color.

### Shape, depth and tilt

- **Sticky notes have square corners** (no border radius), apart from the folded corner.
- **Shadow:** notes use `filter: drop-shadow(0 5px 5px rgb(28 25 23 / 0.28)) drop-shadow(0 1px 1px rgb(28 25 23 / 0.15))`.
  Use a drop-shadow filter, not `box-shadow`, so the shadow follows the cut corner.
- **Tilt:** each note is rotated a little, alternating between −0.6° and +0.6° (vary it, e.g.
  by position in the list, so it's stable rather than random on every render). Never more
  than ±0.6° on anything with text you read; small decorative items (active tab, sticker
  buttons, tape) go up to ±3°.
- **"Sticker" buttons** (primary actions): note-colored fill, 2px `--text` border, a hard
  `3px 3px 0 var(--text)` shadow, Caveat 22–24px, tilted −1.5°. When pressed, they move 2px
  down and right and the shadow shrinks to `1px 1px 0`, as if pressed onto the page.

### Spacing and touch targets

Keep the existing `--space-*` scale. Every tappable thing is at least 44×44px (the tap area
can be bigger than what's drawn, e.g. inside Form dialogs, see below), including the
check circle, Edit and the list's pencil and ✕ buttons.

## Components

### Folded corner

The bottom-right corner of every sticky note is folded up. The cut part is **see-through**
(the paper and its lines show through), and the fold is the theme's **fold** color.

```css
.note {
  position: relative;
  background: linear-gradient(315deg, transparent 14px, var(--note) 14px);
}
.note::after {          /* the fold */
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  width: 20px;
  height: 20px;
  background: linear-gradient(315deg, transparent 50%, var(--fold) 50%);
}
```

Fold size: 20px on task notes, 22px on the shopping list sheet. The transparent stop in the
note's gradient is the fold size ÷ √2 (14px for 20px, 15.5px for 22px).

### Task note (replaces TaskCard)

Layout matches today's card: check on the left, then the name, the meta line, notes and steps,
with **Edit** on the right.

- Note color: theme **note**. Padding `20px 12px 14px 14px` (the top leaves room for the tape).
- **Tape:** at the top-left (`top: −10px; left: 18px`), rotated −3°, the urgency tape color,
  opacity 0.94, small shadow `0 1px 2px rgb(0 0 0 / 0.18)`. The label is Inter 10.5px bold,
  uppercase, letter-spacing 0.08em, padding `3px 10px`. It replaces the urgency badge on the
  card.
- **Name:** Caveat 700, 26px, line-height 1.05.
- **Meta line:** Inter 12.5px, `--text-on-note`, e.g. "2 days overdue · Every week". The
  category link (on Home) is a small chip: white at 60% opacity, 1px border in `--text` at
  25%, radius 3px, Inter 12px semibold.
- **Steps counter** ("1/3 steps") and **Done today** stay pill buttons: white at 55%, 1px
  border in `--text` at 35%.
- **Notes text:** Inter 13px italic, `#44403C`.
- **Steps:** each step is a 32px-tall row on faint ruled lines (`rgb(28 25 23 / 0.14)`), in
  Caveat 22px, with an 18px checkbox (`accent-color: var(--text)`). Ticked steps are crossed
  off at 55% opacity.
- **+ Add step** and **Edit:** Inter 13px semibold in `--text`. Edit is underlined.
- **"This time" tag:** **Not designed yet.**

### Check circle (not done)

A **dashed circle with a dashed check inside**, both in the theme's **ink**. It reads as "the
stamp lands here".

- 36px graphic in a 44px button. Circle radius 15.5, stroke 2px, `stroke-dasharray: 4.5 3`,
  filled white at 35%.
- Check path `M11.5 17.5l4.5 4.5L25 13` (36×36 viewBox), stroke 2.5px, round caps,
  `stroke-dasharray: 3 3`, opacity 0.55.
- Hover / pressed: the dashes go solid and the check goes to full opacity, just before the
  stamp lands.

```html
<svg viewBox="0 0 36 36" aria-hidden="true">
  <circle cx="18" cy="18" r="15.5" fill="rgb(255 255 255 / 0.35)" stroke="var(--ink)"
          stroke-width="2" stroke-dasharray="4.5 3" />
  <path d="M11.5 17.5l4.5 4.5L25 13" fill="none" stroke="var(--ink)" stroke-width="2.5"
        stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 3" opacity="0.55" />
</svg>
```

### DONE stamp (done)

A rubber stamp in the theme's **ink** replaces the check circle once a task is done. Tapping
the stamp un-completes the task, as tapping the filled check does today.

- 48px graphic, rotated −14°, opacity 0.88.
- An outer ring (r 21, stroke 3), an inner dashed ring (r 17, stroke 1, dasharray 2 2), a bold
  check (stroke 4.5) and "DONE" (Inter 800, 6.5px, letter-spacing 1.2) under the check.
- Rough ink edges come from an SVG filter: `feTurbulence` (fractalNoise, baseFrequency 0.9,
  2 octaves) feeding `feDisplacementMap` with scale 2.2. Give the filter a unique id per
  stamp, or define it once in the page.
- Ink is the theme's ink, not red, because red means overdue.

```html
<svg viewBox="0 0 48 48" aria-hidden="true" class="stamp">
  <defs>
    <filter id="stamp-ink" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
    </filter>
  </defs>
  <g filter="url(#stamp-ink)">
    <circle cx="24" cy="24" r="21" fill="none" stroke="var(--ink)" stroke-width="3" />
    <circle cx="24" cy="24" r="17" fill="none" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2 2" />
    <path d="M14.5 22.5l6 6L33.5 15" fill="none" stroke="var(--ink)" stroke-width="4.5"
          stroke-linecap="round" stroke-linejoin="round" />
    <text x="24" y="37.5" text-anchor="middle" font-family="Inter, sans-serif" font-size="6.5"
          font-weight="800" letter-spacing="1.2" fill="var(--ink)">DONE</text>
  </g>
</svg>
```

**Stamp animation ("thunk"):** plays only when the user completes a task, not when a
completed task is first shown (e.g. on page load or a sync from another device).

```css
.stamp { transform: rotate(-14deg); opacity: 0.88; }
.stamp.justStamped { animation: thunk 320ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both; }
@keyframes thunk {
  0%   { transform: rotate(-22deg) scale(1.9); opacity: 0; }
  55%  { transform: rotate(-12deg) scale(0.9); opacity: 0.95; }
  100% { transform: rotate(-14deg) scale(1);   opacity: 0.88; }
}
@media (prefers-reduced-motion: reduce) {
  .stamp.justStamped { animation: none; }
}
```

**Completed note:** the whole note at 85% opacity, name crossed off, tape "DONE TODAY".
It stays under **Completed** as today.

### Top bar

- Paper at 94% opacity, 1.5px `--line-soft` bottom border.
- Logo (the sticky-note mark, 26px) + wordmark "task**master**": Inter 700, 17px, "master"
  in the theme's ink. This replaces the placeholder logo.
- **Sign out** stays on the right. The **theme picker** goes in a small menu here; see
  "Theme switching".

### Bottom tab bar (phones)

- Paper background, 1.5px `--text` top border, 74px tall plus the safe area.
- Icons and labels in `--text`, labels Inter 12px.
- **Active item:** a small sticky note behind it: note color, rotated −2°, shadow
  `0 4px 8px -4px rgb(28 25 23 / 0.45)`, label bold.
- The desktop top-bar nav uses the same active treatment.

### Category tabs

- **Inactive:** white card, 1.5px `#D6D3D1` border, square corners, Caveat 700 22px,
  padding `4px 12px 2px`.
- **Active:** note color, 1.5px `--text` border, rotated −2°, hard shadow `2px 2px 0 var(--text)`.
- **Dragging:** lift it with the note drop shadow and rotate it to +3°.
- **+ (add category):** 34px square, 1.5px dashed `#78716C` border, no fill.
- A 1.5px dashed `--line-dashed` line under the strip replaces today's solid border.

### Page heading row (Chores and list tabs)

The category name in Caveat 700 42px. **Rename** and **Delete** are text buttons in Inter 13px
semibold (`--text` and `--danger`).
**+ Add task** is a sticker button (see "Shape, depth and tilt").

### Home

- "Coming up" in Caveat 42px, with the date on the right in Inter 13px `--text-muted`.
- The summary line is Inter 13.5px medium, with links in the theme's ink.
- **Shopping list summaries** ("Groceries: 5 items · 2 probably needed again"): a white tag
  with a 1.5px `--text` border, radius 4px, hard `2px 2px 0` shadow, rotated −1°. The list
  name is in Caveat 20px, the rest in Inter 13px.
- Task notes stack with a 22px gap (room for the tape).

### Shopping list tab

- **Add field:** no box. The text sits on a 2px `--text` underline ("pen line"), in Caveat 24px.
  **Add** is a sticker button. Keep a real `<label>` (it can be visually hidden).
- **On the list:** one tall sticky note in the theme color, with ruled lines every 44px
  (`rgb(28 25 23 / 0.15)`). Stop the lines before the folded corner. Each item is a 44px row:
  checkbox (20px, `accent-color: var(--text)`), name in Caveat 700 25px, note in Inter 12px
  `#44403C`, then the pencil and ✕ icon buttons. The section title ("ON THE LIST" with a count
  badge) is Inter 13px bold uppercase; the badge is `--text` with white text.
- **Probably time again:** a **white index card** with a 1.5px dashed `#78716C` border,
  rotated +0.6°, so suggestions look different from items already on the list. Item names in
  Caveat 23px, "bought 15 days ago · usually every 2 weeks" in Inter 12px `--text-muted`.
  **Add** is a small sticker-style button without tilt; **Not yet** is a text button.
- **Bought today:** crossed-off items in Caveat 22px, `#78716C`, after a "Bought today:" label.
  **Not designed yet** for more than a few items; keep today's section layout until it is.

### Dialogs

Three kinds of paper, chosen by how big and how serious the dialog is. All of them sit over
a dimmed page (`rgb(28 25 23 / 0.5)`), have square corners and a drop shadow
(`0 18px 22px rgb(0 0 0 / 0.45)`), and keep today's behavior (native `<dialog>`, focus,
Escape to close).

**Masking tape** holds dialogs on: a 96×22px strip at the top centre, `rgb(231 220 196 / 0.92)`,
rotated ±2°. It's beige on purpose, so it's never mistaken for urgency tape.

| Kind | Paper | Used for |
| --- | --- | --- |
| **Form** | Lined notepad page, nearly full screen on phones (14px side margins) | Task form, list item edit, New category, Rename. See "Form dialog" below |
| **Small** | A sticky note in the theme color with a folded corner, rotated −1° | Short questions with one or two fields: "When did you do …?" |
| **Warning** | A white index card (`--card`) with a red line under the title (`rgb(239 68 68 / 0.45)`, 2px) and red tape reading "CAN'T BE UNDONE", rotated +0.8° | Every delete or forget confirmation |

- **Title:** Caveat 700, 32px. On a Form dialog the title is a small label instead (see below).
- **Fields:** no boxes. The value sits on a 2px `--text` underline ("pen line"), Inter 16px.
  Dropdowns and dates show a chevron or calendar icon at the end of the line. Labels are
  Inter 13px semibold; hints Inter 12.5px `--text-muted` (`--text-on-note` on a sticky note).
- **Buttons:** **Cancel** is an underlined text button. The main action is a sticker button:
  note-colored on paper or index card, **white** on a sticky note (so it stands out from the
  note). On a Warning card it's a red sticker (`#F87171` fill, `--text` text and border, hard
  shadow), labeled with the action, e.g. "Delete category" or "Forget item".
- **Delete inside a form** is a red text button on the left of the button row.

#### Form dialog

A notepad page where **everything sits on the paper's lines**, like handwriting on a pad.
Approved layout: the "Edit task, simplified" board.

- **Paper:** `--paper` with blue rules every **30px** (closer than the page's 32px) and the red
  margin line 13px from the left edge. Rules are drawn from the top of the dialog, with the
  tiled technique from "Paper" (tile `100% 30px`, rule `rgb(59 130 246 / 0.2)`).
  Padding: 30px top, 30px left (clear of the margin line), 22px right.
- **The line grid is the layout.** Every block's height is a whole number of lines (30px),
  and gaps between sections are exactly one empty line. Text is aligned to the bottom of its
  line, with its baseline 2–4px above the rule. Handwriting may dip onto the rule. Don't use
  `gap` or margins that aren't multiples of 30px.
- **Rows, top to bottom:**
  1. Title as a small label: Inter 12px bold, uppercase, letter-spacing 0.1em, `--text-muted`
     ("EDIT TASK", "NEW TASK"). One line.
  2. **Name:** two lines tall, Caveat 700 34px, on a **solid** 2px `--text` pen line that sits
     on the rule. No "Name" label (the input keeps `aria-label="Name"`).
  3. One empty line, the **Repeats / One-off** tabs (one line, styled like the category tabs),
     one empty line.
  4. **Schedule rows,** one line each: label on the left (Inter 14px **semibold**, `--text`),
     value on the right (Inter 15px regular) with a chevron. Repeating tasks show **Repeats**
     ("Every week"), **Counted from** ("Last time done" / "Fixed dates") and **Next due**
     (or First due). One-offs show only **Due date** ("None" when empty). Tapping a row opens
     its picker right below it (see "Schedule pickers").
  5. One empty line, then **STEPS (optional)**: the label style above, with "(optional)" in
     normal weight and lowercase. Each step is one line, Caveat 700 24px, with a faint ✕
     (50% opacity) on the right. **+ Add step** goes on the next line, Inter 13.5px semibold in
     the theme's ink. The per-step "Every time / This time" menu is not shown in the list:
     "this time" steps show the small tag, and tapping a step opens its options. **Not
     designed yet:** the step options and the "this time" tag.
  6. One empty line, then **NOTES (optional)** and the notes text (Inter 15px) on the next line.
  7. The button row at the bottom, off the grid: **Delete** (red text) on the left, then
     **Cancel** (text) and **Save** (sticker).
- **Dotted lines under editable text:** every editable value except the name has a 2px
  dotted `#A8A29E` underline that sits exactly on the rule: under each step's text (stopping
  before its ✕), under the notes line, and under each schedule value (not its label). The
  name keeps its solid pen line, so it reads as the main field.
- **Tap areas:** rows are 30px tall to stay on the lines. Make the tap area of schedule
  rows, steps and ✕ buttons at least 44px tall (e.g. with a pseudo-element or negative
  margins) without moving the text off the lines.
- **Masking tape:** the beige masking tape, hanging off the top edge as on other dialogs.
- **Button row:** pinned to the bottom of the dialog on a strip of `--paper`, with a 1.5px
  dashed `--line-dashed` line above it. The form above it scrolls, and the paper's lines
  scroll with the text (`background-attachment: local` on the scrolling part) so text stays
  on the lines.
- The other Form dialogs (list item edit, New category, Rename) follow the same grid and rules.

#### Schedule pickers

Approved on the "Pickers" boards. A picker opens **inline**, directly under its row, on the
same 30px line grid; everything below moves down by whole lines. Only one picker is open at a
time: opening another closes it, and tapping the open row closes it. The open row's value
and chevron turn the theme's **ink** and the chevron points down (`aria-expanded`). Each
picker ends with one empty line. Changes show in the row's value straight away and are
saved with the form.

**Hand-drawn loop:** marks the current choice among handwritten options (the quick picks
below and the chosen calendar day). An ink stroke (2.2px, round caps) shaped as a loose oval
that overshoots where it starts:

```html
<svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
  <path d="M2 10 C 6 8.6, 10 7, 14 6 C 35 0, 88 1, 96 12 C 102 23, 60 29, 28 27 C 6 25, -2 15, 9 8 C 12 6.2, 15 5.4, 19 4.6"
        fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round"
        vector-effect="non-scaling-stroke" />
</svg>
```

Where the pen **finishes**, it runs a little past the loop and out of it, leaving a small
nub: keep that imperfection. The loop is animated backwards along the path (see below), so
the nub is at the path's start. The calendar day uses its own, rounder loop at 36×28
(`M7 6 C 13 1, 30 2, 32 12 C 34 22, 18 27, 9 23 C 2 20, 2 10, 10 5`).

On a word, it's stretched to the word (2px wider on each side, 27px tall) and sits 4.5px below the
bottom of the word's line, so it wraps round the word without cutting through it.

**Circling animation:** when the user picks something, the loop draws itself on like a pen
stroke. It's drawn backwards along the path (from the path's end towards its start), which
gives the approved direction. Only on a pick, not when a picker opens with a
choice already circled. Give the path `pathLength="1"` so the same CSS works at any size:

```css
.loop path { stroke-dasharray: 1; stroke-dashoffset: 0; }
.loop.justPicked path { animation: circle 320ms cubic-bezier(0.3, 0, 0.2, 1) both; }
@keyframes circle { from { stroke-dashoffset: -1; } to { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) { .loop.justPicked path { animation: none; } }
```

**Repeats** (three lines, indented 12px):
1. "**Every** − *n* +" and the unit tabs. "Every" and the number are Caveat 700 (24px and
   26px). **−** and **+** have no boxes: hand-drawn strokes (3px, slightly wavy), each a 26px
   button, lowered 3px to sit with the writing. The number sits in a fixed 22px space between
   them so both signs are the same distance from it (it's nudged 4px left, because Caveat's
   digits sit right of centre). Range 1–99. The unit tabs (**day / week / month**, plural
   when the number isn't 1) are small category-style tabs: Caveat 700 19px, 24px tall,
   sitting 4px above the line.
2. Quick picks as handwritten words with no boxes: **Daily · Weekly · Biweekly · Monthly**
   (Caveat 700 21px, `--text-muted`). The one matching the current setting is in **ink** with
   the hand-drawn loop around it. "Biweekly" means every 2 weeks.
3. Empty line.

**Counted from** (two options, two lines each, then an empty line): a radiogroup. Each option
has a 22px radio drawn like the task check: a dashed ink circle; the chosen one is a solid
ink circle with an ink dot. Title on the first line in handwriting (Caveat 700 23px), hint
on the second (Inter 12.5px `--text-muted`):
- **Last time done**: "Counted from the day you do it."
- **Fixed dates**: "Stays on set days, e.g. bins every Tuesday."

**Next due / Due date** (one line each, top to bottom):
1. Quick picks **Today · Tomorrow · In a week**, styled exactly like the Repeats quick picks:
   handwritten words with no boxes (Caveat 700 21px, `--text-muted`), and the one matching
   the chosen date in ink with the hand-drawn loop around it.
2. Month and year in Caveat 700 22px, with ‹ › to change month.
3. Weekday initials (Inter 11px bold, `#78716C`), weeks starting on Sunday.
4. One line per week, 7 equal columns, the day number (Inter 14px) sitting on the line. Today
   is bold and underlined; past days are `#A8A29E` but **can still be picked**, because the
   app allows a due date in the past (e.g. a chore that's already overdue). The mockup shows
   them as disabled; that's wrong. The chosen day is bold, in ink, with the hand-drawn loop
   around it.
5. The hint, e.g. "Moves with the interval until you pick a date."
For one-offs, add a way to clear the date (e.g. a "No due date" quick pick), since the date is
optional.

### Messages (toasts)

Short messages at the bottom of the screen, e.g. "“Clean bathroom” done. Next due Mon, Dec 14."
with Undo. They keep today's behavior (timing, one at a time, announced to screen readers).

- **Card:** white, 2px `--text` border, hard `4px 4px 0 var(--text)` shadow, square corners,
  rotated −1°. Full width minus 16px each side, above the bottom tab bar. Text is Inter 14px;
  the task part ("“Clean bathroom” done.") is semibold.
- **After completing a task:** a small DONE stamp (34px, the theme's ink, no "DONE" text at
  this size) on the left of the message.
- **Undo:** a small sticker in the theme color: 2px `--text` border, Caveat 700 22px, rotated
  −2°, at least 40px tall.
- **Dismiss (✕):** a 36×40px icon button.
- **Error:** the card is light red (`#FEE2E2`) with red tape (`#F87171`) at the top-left
  reading "COULDN'T SAVE", and the error message as the text.
- **Appearing:** slides up and settles at its tilt, like being stuck down:

```css
.toast { animation: stickOn 260ms cubic-bezier(0.2, 0.9, 0.3, 1.15) both; }
@keyframes stickOn {
  0%   { transform: translateY(90px) rotate(4deg); opacity: 0; }
  100% { transform: translateY(0) rotate(-1deg);  opacity: 1; }
}
@media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
```

### Not designed yet

Keep the current style for these until a mockup is approved:

- Step options in the Form dialog, and the "this time" tag
- Sign-in page
- Calendar (Stage 5)
- Empty states ("All caught up", "Nothing on the list")
- Loading and error states, including "The database needs updating"
- The quick "Add step" field on task notes
- Desktop layout beyond the top bar (the mockups are phone-sized)

## Theme switching

- Neon yellow is the default.
- Apply a theme with an attribute on `<html>`: `data-theme="yellow" | "green" | "blue" |
  "pink" | "orange" | "purple"`. Each theme only sets `--note`, `--fold` and `--ink`; every
  component reads those, so no component needs to know which theme is on.
- The picker is a row of six round swatches (20–22px, white ring, the selected one ringed in
  `--text`), each a real button labeled e.g. "Mint green theme". In the mockups it sits in the
  top bar; in the app it goes in a small menu by Sign out.
- **Open question (the user decides this with Claude Code):** save the theme on the device
  only, or on the account so it follows the user to every device? Saving it on the account
  needs a place in the database (e.g. a user settings row) and should sync live like the rest
  of the app. Saving it per device works like the existing remembered settings
  (`useStoredFlag`). Either way, apply the theme before the first paint so the app doesn't
  flash the default yellow. Record the decision here once it's made.

```css
:root, [data-theme='yellow'] { --note: #FDE047; --fold: #EAB308; --ink: #854D0E; }
[data-theme='green']  { --note: #86EFAC; --fold: #22C55E; --ink: #166534; }
[data-theme='blue']   { --note: #7DD3FC; --fold: #0EA5E9; --ink: #075985; }
[data-theme='pink']   { --note: #F9A8D4; --fold: #EC4899; --ink: #9D174D; }
[data-theme='orange'] { --note: #FDBA74; --fold: #F97316; --ink: #9A3412; }
[data-theme='purple'] { --note: #C4B5FD; --fold: #8B5CF6; --ink: #5B21B6; }
```

## Logo

The sticky-note mark: a neon-yellow note with a folded corner, a bold check and two lines.

- `design/logo/taskmaster-logo.svg`: the mark and the wordmark.
- `design/logo/taskmaster-icon.svg`: a square app icon (512×512, note on a dark background),
  for the browser tab and the installable app's home-screen icon (Stage 6).
- In the top bar the mark follows the theme: note fill in the theme's **note** color, outline
  and check in `--text`.
- The wordmark text in the SVG uses system fonts. Convert it to outlines before it's used as
  a final asset.

## Accessibility

- All text meets 4.5:1 (see the contrast notes above). Ink on notes is for graphics or large
  text only.
- Tilts stay small (±0.6° on anything you read). The stamp animation is turned off with
  `prefers-reduced-motion`.
- Urgency always has its label on the tape; done always says DONE.
- Every control stays a real `<button>`, `<a>`, `<input>` or `<label>`. Decorative SVGs (tape,
  fold, stamp, check graphics) are `aria-hidden`, and the buttons around them keep their
  labels ("Complete Vacuum", "Mark Vacuum not done").
- Keep the visible focus outline, in `--text` (2px, offset 2px).

## Implementation notes (for when the restyle starts)

- `src/index.css` already defines every color, spacing and radius as a variable. Add the
  tokens above there and switch the existing ones over (`--color-bg` → paper,
  `--color-accent` → the theme's ink, and so on), rather than hard-coding values in modules.
- The task card's colored `border-left` and the `UrgencyBadge` become the tape. Keep the
  `--color-urgency-*` names for the calendar, but point them at the tape colors.
- Do it one screen at a time, each with fresh screenshots (`npm run screenshots`) for review:
  tokens and paper → task note, check and stamp → tabs, nav and top bar → shopping list →
  theme picker.
- Browser tests find things by role and label, so the restyle shouldn't break them, but the
  stamp must keep the check button's accessible name.

## Mockups

Approved mockups are on the design canvas "Taskmaster sticky-note UI concepts" (the Home,
Chores and Shopping list boards, Theme colors, the dialog boards and the message boards). The board titled "First concept" is
an early idea from before the real screens were known: where it differs, this file wins.

## Changelog

- **2026-12-07:** First version. Sticky-note look, six themes, urgency tape, dashed check
  circle, DONE stamp with the "thunk" animation, see-through folded corners, Home, Chores and
  shopping list screens, and the sticky-note logo.
- **2026-12-07:** Dialogs (Form, Small and Warning papers, masking tape) and messages (toasts,
  including the error style and the "stick on" animation). The task form's layout is still
  being simplified. Theme saving is an open question for the user and Claude Code.
- **2026-12-07:** Form dialog approved: lined notepad on a 30px grid with text on the lines,
  the name as the headline, schedule as tappable rows, a plain list of steps, and dotted
  underlines under editable text.
- **2026-12-07:** Schedule pickers approved: inline on the line grid, handwritten quick picks
  circled by hand, boxless − / +, Counted from radios, and the lined calendar. Paper lines
  are drawn as repeating tiles so none drop out.
