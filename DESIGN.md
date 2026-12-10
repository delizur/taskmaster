# Taskmaster design spec

> **Status: being built.** The user has approved starting the restyle (2026-12-07). Build
> what's specified here, following "Implementation notes" at the end. This file is still
> being added to as more is designed: re-read it before each piece of UI work, and keep the
> current look for anything under **Not designed yet**. Don't edit this file; ask the user
> if something here is unclear or doesn't work in practice.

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
- **Done today** stays a pill button: white at 55%, 1px border in `--text` at 35%. (The
  steps counter is handwritten now: see "Steps on a task note".)
- **Notes text:** Inter 13px italic, `#44403C`.
- **Steps, "+ add step" and the "this time" tag:** see "Steps on a task note" below.
- **Edit:** Inter 13px semibold in `--text`, underlined.

### Steps on a task note

Approved on the "Steps on a task note" board. Behaviour stays as built (collapsing from 2
steps, remembered per device; quick add; ticking saves straight away).

- **Steps counter:** handwritten, Caveat 700 19px, with a hand-drawn arrow (12px, 3.2px
  stroke) that points right when closed and down when open: "▸ 1/4 steps". It's the toggle
  button (`aria-expanded`), no pill.
- **The list:** written on faint ruled lines across the note, one step per **32px** line
  (`rgb(28 25 23 / 0.16)`, drawn as repeating tiles like the paper). Each step: a
  **hand-drawn box** (18px, a slightly wobbly square, 1.6px `--text` stroke, white at 45%
  inside) and the name in Caveat 700 23px sitting on the line. Keep a real checkbox (it can
  be visually hidden) so it's still a checkbox for keyboards and screen readers.
- **Ticking a step:** the shared tick animation, see "Ticking a hand-drawn box" below. The
  name fades to 60%. Unticking removes the tick, line and dot at once.

  ```html
  <svg viewBox="0 0 18 18"><path d="M2.2 2.6 C 6 2, 12 2.2, 15.8 2.4 C 16 7, 15.6 12, 15.7 15.6 C 11 16, 6 15.7, 2.4 15.8 C 2.1 11, 2.3 6.5, 2.2 2.6 Z" /></svg>  <!-- box -->
  <svg viewBox="0 0 24 22"><path d="M3 12.5 C 5 14, 7 16.5, 8.5 19 C 11 13, 15.5 6.5, 22 1.5" pathLength="1" /></svg>  <!-- tick, 24×22, placed 1px left and 6px above the box -->
  ```
- **"This time" tag:** pencilled after the name: "(this time)" in Caveat 600 17px,
  `--text-muted`. No pill.
- **+ add step:** handwritten, Caveat 700 20–21px in the theme's ink, on the line after the
  last step (or after the meta line on a note with no steps). Same style everywhere it appears.
- **Adding a step** (quick add), three lines:
  1. A dashed empty box (the box path, dasharray 3 2.5, 40% opacity) and the new step's
     name on a 2px dotted `#78716C` pen line (Caveat 700 23px), with a small white **Add**
     sticker (56px wide, 2px `--text` border, hard `2px 2px 0` shadow, rotated −2°, Caveat
     19px) at the right end of the same line.
  2. **This time · Every time** as handwritten picks (Caveat 700 19px), the current one in
     ink with the hand-drawn loop, like the schedule quick picks. "This time" is the default,
     as today.
  3. **done** (Caveat 700 20px, `--text`) on its own line, centred under **Add**. This line
     has no ruled line under it.
  **Add** (or Enter) saves the step: it drops into the list with its box, and a fresh empty
  line opens for the next one. **done** (or Escape) closes the add line.

### Ticking a hand-drawn box

Every hand-drawn box (steps on task notes, steps on desktop notes, shopping list items) ticks
the same way. Build it once and use it everywhere. Approved on the "Groceries tab, full"
board; the same animation is on the step boards.

**Timeline, from the tap:**

| When | What | How |
| --- | --- | --- |
| 0ms | **Box gives** under the finger | scale 1 → 0.92 (40%) → 1.04 (75%) → 1, 220ms, `cubic-bezier(0.3, 0, 0.2, 1)` |
| 0ms | **Ink tick** draws into the box | `stroke-dashoffset` 1 → 0 with `pathLength="1"`, 200ms, `cubic-bezier(0.3, 0, 0.2, 1)`; 2.6px stroke in the theme's ink |
| 180ms | **Name fades** | to 60% opacity on steps, to `#78716C` on list items, 200ms |
| 200ms | **Pen strike** across the name | a 2px ink line from 2px before the word, rotated −1.5°, `transform-origin: left`; `scaleX` 0 → 1.03 (85%) → 1.02, **120ms, `cubic-bezier(0.8, 0, 1, 0.6)`**: it starts slowly and whips across, stopping hard just past the end of the word |
| 300ms | **Word jolts** as the pen lands | translateX 0 → 1.5px with 0.3° tilt (35%) → −0.5px (70%) → 0, 200ms ease-out |
| 310ms | **Ink dot** where the pen lifted | a 5px ink blob (`border-radius: 50% 45% 55% 50%`) centred on the right end of the line; scale 0 → 1.25 → 1, 160ms ease-out |

```css
@keyframes tick-draw { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }
@keyframes tick-give { 0% { transform: scale(1) } 40% { transform: scale(.92) } 75% { transform: scale(1.04) } 100% { transform: scale(1) } }
@keyframes pen-strike { 0% { transform: rotate(-1.5deg) scaleX(0) } 85% { transform: rotate(-1.5deg) scaleX(1.03) } 100% { transform: rotate(-1.5deg) scaleX(1.02) } }
@keyframes pen-jolt { 0% { transform: none } 35% { transform: translateX(1.5px) rotate(.3deg) } 70% { transform: translateX(-.5px) } 100% { transform: none } }
@keyframes ink-dot { 0% { transform: scale(0); opacity: 0 } 50% { transform: scale(1.25); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
```

- **Only the box just ticked animates.** Anything already done shows the finished state (tick,
  line at `scaleX(1.02)`, ink dot) with no animation, including on first load.
- **Unticking** removes the tick, line and dot at once (no reverse animation).
- **Saving:** save straight away on tap, as today. The animation doesn't delay the save.
- **Reduce motion:** everything appears at once in its finished state.
- **Optional:** a very short vibration (`navigator.vibrate(8)`) when the pen lands, where the
  browser supports it. Leave it out if it feels like too much in practice.
- Shopping lists add a move to **Bought today** after this; see "Shopping list tab".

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

**Moving to Completed, in order:**
1. The stamp's thunk plays in place (320ms) and finishes. The note doesn't move while it
   plays.
2. A short pause (about 250ms) so the stamped note can be seen.
3. The note glides to its place under **Completed** (about 400ms, ease-in-out), fading to
   its completed look on the way. The notes below it close the gap at the same time, and
   the ones it passes make room, also smoothly: nothing jumps. Animate positions with
   transforms (e.g. measure before and after, then animate the difference) so it stays
   smooth on phones.
- **Undo** (or tapping the stamp) runs it backwards: the stamp is removed and the note
  glides back to its place in the list.
- **Reduce motion:** no thunk and no glide. The stamp appears, and after the same short
  pause the note is shown in its new place.
- If several tasks are completed quickly, each finishes its own sequence; a later one
  doesn't cut an earlier one short.

### Top bar

- Paper at 94% opacity, 1.5px `--line-soft` bottom border.
- Logo (the sticky-note mark, 26px) + wordmark "task**master**": Inter 700, 17px, "master"
  in the theme's ink. This replaces the placeholder logo.
- **Settings** is on the right, where Sign out used to be (Sign out moves to the Settings
  page). The **theme picker** sits just left of it: colored dots on phones, a Theme button
  with a picker card on desktop; see "Theme switching" and "Settings page".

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

Approved on the "Groceries tab, full" board (phone) and "Desktop — Groceries tab". Top to
bottom on phones:

1. **Category tabs** and the **heading row** (list name, Rename, Delete).
2. **Planned shops:** each planned shop (e.g. "Big shop") is an ordinary **task note** with its
   urgency tape, check circle and Edit, and "· 2 items on the list" added to its meta line
   (the count of items on this list). Several planned shops stack with the usual 22px gap.
3. **plan a shop:** handwritten, Caveat 700 21px in the theme's ink, with a small calendar icon
   (16px, 2.2px ink stroke) before it, left-aligned, 32px tall (44px tap area). No "+". It
   opens the Plan a shop dialog. It's there whether or not a shop is already planned.
4. **Add field:** no box. The text sits on a 2px `--text` underline ("pen line"), in Caveat 24px.
   **Add** is a sticker button. Keep a real `<label>` (it can be visually hidden).
5. **On the list:** one tall sticky note in the theme color, with ruled lines every 44px
   (`rgb(28 25 23 / 0.15)`). Stop the lines before the folded corner. Each item is a 44px row:
   the **hand-drawn box** from "Steps on a task note" (drawn at 20px), name in Caveat 700 25px,
   note in Inter 12px `#44403C` (cut off with an ellipsis if long), then the pencil and ✕ icon
   buttons. Keep a real checkbox underneath for keyboards and screen readers. The section
   title ("ON THE LIST" with a count badge) is Inter 13px bold uppercase; the badge is
   `--text` with white text.
6. **Probably time again:** a **white index card** with a 1.5px dashed `#78716C` border,
   rotated +0.6°, so suggestions look different from items already on the list. Item names in
   Caveat 23px, "bought 15 days ago · usually every 2 weeks" in Inter 12px `--text-muted`.
   **Add** is a small note-colored sticker-style button without tilt (Caveat 700 19px, 1.5px
   `--text` border, 32px tall); **not yet** is handwritten (Caveat 700 19px, `--text-muted`).
7. **Bought today:** a **till receipt** (see below). Hidden when nothing has been bought today.

**Ticking an item** plays "Ticking a hand-drawn box", then the item moves to the receipt:

- At **520ms** the row folds shut: height 44px → 0 and opacity → 0, 240ms ease-in. The rows
  below slide up with it.
- At about **760ms** it appears on the receipt, dropping in as if printed: from 14px above,
  height 0 → 36px, opacity 0 → 1, 320ms `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- **Unticking on the receipt** puts the item straight back on the list; its row unfolds
  (height 0 → 44px, opacity 0 → 1, 240ms ease-out).
- Reduce motion: the item moves at once.

**The receipt:**

- White (`--card`) slip, **84% of the column width** on phones, left-aligned, rotated −1°,
  `filter: drop-shadow(0 3px 3px rgb(28 25 23 / 0.18))`, padding `10px 14px 22px`, 18px above it.
- **Torn zigzag bottom edge**, cut with a mask (12px teeth, 6px deep):

  ```css
  mask:
    linear-gradient(-45deg, transparent 6px, #000 6px) bottom left / 12px 12px repeat-x,
    linear-gradient(45deg, transparent 6px, #000 6px) bottom left / 12px 12px repeat-x,
    linear-gradient(#000, #000) top / 100% calc(100% - 11px) no-repeat;
  ```
  (with the `-webkit-mask` copy). Use `filter: drop-shadow`, not `box-shadow`, so the shadow
  follows the teeth.
- **Header:** "BOUGHT TODAY" on the left and the date ("Mon, Dec 7") on the right, Inter 11px
  bold, uppercase, letter-spacing 0.14em, `--text-muted`, over a 1.5px dashed `#D6D3D1` line
  (6px below the text).
- **Rows,** 36px each: the hand-drawn box in `#A8A29E` with the ink tick in it, the name in
  Caveat 700 22px `#78716C` with the finished pen line and ink dot, then the pencil (15px icon
  at 60% opacity, 44px tap area). The checkbox stays real and checked
  (`aria-label` e.g. "Butter bought, untick to put it back").
- The receipt simply grows with more items.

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
| **Warning** | A white index card (`--card`) with a red line under the title (`rgb(239 68 68 / 0.45)`, 2px) and red tape reading "CAN'T BE UNDONE", rotated +0.8° | Every delete confirmation (forgetting a list item happens inside its form instead, see "List item dialog") |

- **Title:** Caveat 700, 32px. On a Form dialog the title is a small label instead (see below).
- **Fields:** no boxes. The value sits on a 2px `--text` underline ("pen line"), Inter 16px.
  Dropdowns and dates show a chevron or calendar icon at the end of the line. Labels are
  Inter 13px semibold; hints Inter 12.5px `--text-muted` (`--text-on-note` on a sticky note).
- **Buttons:** **Cancel** is an underlined text button. The main action is a sticker button:
  note-colored on paper or index card, **white** on a sticky note (so it stands out from the
  note). On a Warning card it's a red sticker (`#F87171` fill, `--text` text and border, hard
  shadow), labeled with the action, e.g. "Delete category" or "Forget item".
- **Delete inside a form** is a red text button on the left of the button row.
- **At desktop width** (approved on the "Desktop — dialog sizes" board), the papers stay the
  same; only the size and position change:
  - **Form:** 480px wide, centred, 56px from the top of the window, and only as tall as its
    content (no stretching to fill). If the window is too short, it stops 56px from the
    bottom and scrolls inside, with the lines scrolling with the text as they already do.
    Keep one empty line between the last row and the button row.
  - **Small:** 400px wide, centred both ways.
  - **Warning:** 420px wide, centred both ways.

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
     value on the right **handwritten** (Caveat 700 22px, on its dotted line) with a chevron. Repeating tasks show **Repeats**
     ("Every week"), **Counted from** ("Last time done" / "Fixed dates") and **Next due**
     (or First due). One-offs show only **Due date** ("None" when empty). Tapping a row opens
     its picker right below it (see "Schedule pickers").
  5. One empty line, then **STEPS (optional)**: the label style above, with "(optional)" in
     normal weight and lowercase. Each step is one line, Caveat 700 24px on its dotted line,
     with "(this time)" pencilled after it where it applies (Caveat 600 18px,
     `--text-muted`), and a small arrow on the right (like the schedule rows) that opens its
     options. **+ add step** goes on the next line, handwritten in the theme's ink. See "Step
     options" below.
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

#### Step options

Approved on the "Step options" and "Removing a step" boards. The step's arrow opens its
options inline, under the step, on the same 30px lines, like the schedule pickers (one open at
a time; the arrow turns ink and points down; `aria-expanded`). Indented 12px:

1. **Every time · This time:** handwritten picks (Caveat 700 21px) with the hand-drawn loop
   around the current one (a radiogroup). Picking one changes the step straight away.
2. **remove step…**: handwritten (Caveat 700 21px) in `--text-muted` (not red). Tapping it
   shows two choices under it, indented a further 14px, one per line; tapping it again hides
   them:
   - **skip this time** (Caveat 700 21px, `--text`) followed by "(comes back next time)"
     pencilled in Caveat 600 18px `--text-muted`, 8px after it, on the same line. The step
     stays in the list crossed out (see below) and comes back next time.
   - **delete for good** (Caveat 700 21px, `--danger`): removes the step for good.
   For a step that's already **this time**, skipping and deleting are the same, so show only
   **delete for good**.
3. One empty line.

**A skipped step** (skipped this time) is shown on its line in pencil: the name crossed out
(Caveat 600 24px, `#A8A29E`), "skipped this time" pencilled after it (Caveat 600 18px
`#A8A29E`), and **restore** handwritten in the theme's ink on the right.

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

#### List item dialog

Approved on the "Dialog — Edit item" board. A **Form dialog** on the 30px grid, same paper,
tape and rules. Rows:

1. **EDIT ITEM** label (one line).
2. **Name** (two lines, Caveat 700 34px, solid pen line). Placeholder "e.g. Milk".
3. One empty line, **NOTE (optional)**, then the note on its dotted line (Inter 15px,
   placeholder "e.g. 2L, the oat one").
4. One empty line, **USUALLY NEED IT AGAIN AFTER (optional)**, then one line holding a small
   **number blank** (46px wide, Caveat 700 26px, centred, on a 2px dotted `#A8A29E` line;
   `inputmode="numeric"`, `aria-label="Number"`) and, 12px after it, **days · weeks** as
   sticky toggles styled like Repeats / One-off (a radiogroup labeled "Unit").
5. A **hint** on the next line (Inter 12px, line-height 15px, `--text-muted`, up to two lines
   inside the one 30px line): "Leave it blank and Taskmaster learns it from your shops. So far:
   about every 9 days." Leave out "So far…" until there's a learned gap.
6. One empty line, then **forget item…** handwritten (Caveat 700 21px, `--text-muted`, a toggle
   with `aria-expanded`), like "remove step…". Tapping it shows, indented 14px:
   - **forget for good** (Caveat 700 21px, `--danger`), which forgets the item straight away
     and closes the dialog;
   - on the next line, pencilled: "no more suggestions, and its history goes too" (Caveat 600
     18px, `--text-muted`).
   Tapping **forget item…** again hides them. This replaces the separate Forget warning card.
7. Button row: **Cancel** and **Save**. No Delete (removing from the list is the ✕ on the row;
   forgetting is above).

#### Plan a shop dialog

Approved on the "Dialog — Plan a shop" board. A **Form dialog** like the task form, with fewer
rows:

1. **PLAN A SHOP** label (EDIT SHOP when editing one).
2. **Name** (two lines), placeholder "e.g. Big shop".
3. One empty line, **Repeats · Once** sticky toggles, one empty line.
4. **Schedule rows** (handwritten values with chevrons, opening the usual pickers):
   - Repeats: **Repeats** ("Every Wednesday") and **Next shop** ("Wed, Dec 9").
   - Once: **Date** ("Wed, Dec 9").
5. A hint line (Inter 12px `--text-muted`): "The day you plan to go. It shows on Home and the
   calendar." for Once; "Shows on Home and the calendar, with what's on the list." for Repeats.
6. One empty line, **NOTES (optional)** and the notes line.
7. Button row: **Cancel** and **Plan shop** (sticker). When editing, **Delete** in red on the
   left and **Save** instead of Plan shop.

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

### Calendar

Approved on the "Calendar" boards. Behaviour stays as built in Stage 5 (views, what each day
shows, what tapping does); this is how it looks.

**The idea:** what's actually due or done is a **sticky note**; future repeats are
**pencilled in** until they become real. Five kinds of entry, each with its own look:

| Entry | Phone month (mark) | Week view and desktop month | Day view card |
| --- | --- | --- | --- |
| **Due** | A scrap of tape in the urgency color (12×6px, rotated −8°) | A small sticky note (theme color, Caveat 700) with a tape tab in the urgency color over its left edge | The full task note (as on Chores): urgency tape, dashed check |
| **Done** | An ink tick (theme ink) | The small note at 80% opacity, name crossed off, a **mini stamp** at the right | The full note with the DONE stamp and a dotted "Done today ✎" to change the date |
| **Set date** (fixed schedule, coming up) | A solid pencil dot (`#A8A29E`) | Pencilled in: Caveat 600, `#78716C`, no note | A pencil-outline card: 1.5px solid `#A8A29E`, no fill, grey "SET DATE" tape |
| **Estimate** (counted from when it's done) | A hollow pencil circle | Pencilled in lighter (`#A8A29E`) with a **"?"** after the name ("Vacuum?") | A pencil-outline card with a **dashed** outline, the name with a "?" ("Vacuum?"), cream "ESTIMATE" tape, "If it's done on time" |
| **Missed** | A grey × | Pencilled in `#A8A29E` and crossed out ("missed" in Inter 11px in the week view) | A pencil-outline card, name crossed out, grey "MISSED" tape, "Nothing was done for this date" |

Tape on calendar cards uses neutral colors for Done, Set date, Estimate and Missed, so it's
never confused with urgency tape. When an entry's name is shortened with "…", the "?" stays
visible after it (keep it outside the part that's cut).

**Shared parts:**
- **Title:** the month ("December 2026"), the week ("Dec 6 – 12") or the day ("Monday,
  December 7") in Caveat 700, 42px (38px for the day, 46px on desktop).
- **Controls:** hand-drawn **‹** and **›** (2.8px pen strokes, 36px buttons) around
  **Today** as a handwritten word (Caveat 700 23px, `--text-muted`); **Month / Week / Day**
  as category-style tabs, the current one a tilted note.
- **Today:** the date number circled with the hand-drawn calendar loop in the theme's ink
  (`M7 6 C 13 1, 30 2, 32 12 C 34 22, 18 27, 9 23 C 2 20, 2 10, 10 5`, 36×28).
- **Wall-calendar card** (month and week): white (`--card`), the note drop shadow, square
  corners, beige masking tape at the top (one strip in the middle on phones, two at the top
  corners on desktop). Grid lines are faint pencil: `#E7E5E4` between cells, `#D6D3D1` under
  the weekday names. Weekday names: Inter 11–12px bold `#78716C`. Days outside the month at
  40–45% opacity. Date numbers are handwritten (Caveat 700, 21px on phones, 23px on desktop).
- **Key:** under the card, a handwritten key (Caveat 600, 19–20px, `--text-muted`) that
  replaces today's legend, showing each kind of entry with its mark or style.
- **Mini stamp** (week view and desktop month): the stamp without "DONE": outer ring
  (r 21, stroke 3.5), inner dashed ring (r 16.5, stroke 1.4, dasharray 2.4 2.4) and check
  (stroke 5), in a 48×48 viewBox, rough-edge filter (displacement scale 1.6), drawn at
  26px (week) or 18px (desktop month), rotated −14°. It plays the **thunk** when a task has
  just been completed (same rules as the big stamp).

**Phone month:** cells 58px tall; the date at the top-left, marks along the bottom (3px
apart). At most 3 marks, then a pencilled **"+N"** (Caveat 700 14px, `#78716C`). Tapping a
day opens it.

**Week view (phone):** one row per day on the wall-calendar card: the weekday (Inter 11px
bold) and the handwritten date in a 58px column, then that day's entries stacked 6px apart.
Small notes tilt slightly (alternating ±0.6°). An empty day says "nothing" in pencil
(Caveat 600 20px `#A8A29E`). Rows are divided by pencil lines.

**Desktop month:** the page column is up to 960px wide with the margin line 16px to its
left. Cells are at least 112px tall, entries stacked 5px apart in Caveat 18px. At most 3
entries, then **"+N more"** pencilled on its own line (Caveat 700 18px, `#78716C`, a little
darker than the entries); on hover or keyboard focus it turns the theme's ink with a dotted
`#A8A29E` underline. It opens that day's Day view. Names that don't fit are shortened with
"…".

**Day view:** on the page's lined paper, laid out on its 32px lines like the Form dialog:
the title sits on a line, and every card is exactly **two lines tall** (64px): the name
on the first line, the details on the second, with one empty line between cards. Text sits
on the lines (baseline 2–4px above the rule). Sticky notes tilt slightly as elsewhere; the
pencil-outline cards **don't tilt**, so their text stays on the lines. Use `outline` with a
negative offset (not `border`) for the pencil outline so it doesn't change the card's height.

### Empty states

Approved on the "Empty states" board. The look follows the mood of the moment: a **stamp**
when you've finished something, a **blank sticky note** when you're just starting, a
**dashed pencil outline** where the first task will go, and **pencil** for quiet moments.
The conditions for each are as built today; only the look and some wording change.

| Where | When | Look | Words |
| --- | --- | --- | --- |
| Home | Things were done and nothing else is due in 7 days | Big stamp | **ALL CAUGHT UP**, then "Nothing else is due in the next 7 days." |
| Home | Nothing due in 7 days, nothing done today | Pencil | "A quiet week ahead." / "Nothing is due in the next 7 days." |
| Home | No chores at all yet | Blank sticky note | **No chores yet** / "Add some under Chores and they'll show up here as they come due." / sticker **Go to Chores** |
| Chores | No categories yet | Blank sticky note | **Start with a category** / "Group your chores, e.g. Cleaning, Laundry or Garden. A shopping list is a category too." / sticker **+ Add a category** |
| A chores tab | No tasks in it yet | Dashed pencil outline | **Add your first task** / "Something you do here, e.g. Water plants." Tapping it opens the new task form. |
| A chores tab | Every task is done for now | Big stamp | **ALL DONE**, then "Nothing left here for now." |
| A list tab | Nothing on the list, nothing bought today | Pencil, on the empty list note | "Nothing on the list." on the first line, "(add what you need above)" on the next |
| A list tab | Everything bought | Big stamp | **ALL BOUGHT**, then "Bought today: …" with what was bought |
| A list tab | No more planned shops | Pencil | "No more shops planned." / "Plan one with "Plan a shop"." |

**Big stamp:** a rectangular rubber stamp, 236×84px, rotated −6°, at 88% opacity, in the
theme's **ink**, centred with a 22px gap above. Under it, the line in pencil (Caveat 600
22px, `--text-muted`, centred).
- **Border:** an outer rounded rectangle (rx 8, 4px stroke) and a dashed inner one
  (6px inset, rx 5, 1.4px stroke, dasharray 3 3), with the rough-edge filter
  (`feTurbulence` fractalNoise 0.9, 2 octaves → `feDisplacementMap` scale 2.2).
- **Check:** at the left, a thick rounded check (7px stroke, round caps and joins):
  `M22 41.5 C 26 45.5, 29 49, 31.5 53 C 36.5 44, 43.5 35, 51 28.5`.
- **Words:** **Bebas Neue** (self-host it, e.g. `@fontsource/bebas-neue`), in the space right
  of the check (56px from the left, 12px from the right), centred: ALL CAUGHT UP 28px with
  1.5px letter-spacing, ALL DONE 42px / 4px, ALL BOUGHT 36px / 3px.
- **Speckle:** the check and the words (not the border) also have slight speckled gaps where
  the ink didn't take: the rough-edge filter, then a speckle mask. The words are a little less
  speckled than the check: use `2.95` as the last value of the color matrix for the words and
  `2.75` for the check:

```html
<filter id="stamp-speck" x="-5%" y="-10%" width="110%" height="120%">
  <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="warp" />
  <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.2" result="rough" />
  <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="11" result="grain" />
  <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.2 0 0 0 2.95" result="speckle" />
  <feComposite in="rough" in2="speckle" operator="in" />
</filter>
```
- Give the stamp `role="img"` with its words as the label. It doesn't animate when the page
  loads; if it appears because the last task was just completed, it can use the thunk.

**Blank sticky note:** a note in the theme color, rotated −1.5°, with beige masking tape at
the top centre and the folded corner, 14px below the title. A Caveat 700 30px heading,
Inter 13.5px text (`--text-on-note`), and a **white** sticker button (2px `--text` border,
hard `3px 3px 0` shadow, Caveat 700 23px, rotated −1.5°).

**Dashed pencil outline:** a 96px-tall button, white at 35%, with a 2px dashed `#A8A29E`
outline (outline, not border). A dashed circle with a + (36px, like the check circle), then
the heading in Caveat 700 27px `--text-muted` and the hint in Inter 12.5px `#78716C`.

**Pencil:** the heading in Caveat 700 28px `--text-muted`, the line under it in Caveat 600
22px `#78716C`, and a short wavy pencil underline (120px, 2px `#A8A29E`).

**Empty list note:** the "On the list" note keeps its ruled lines, drawn inside the note's
edges (not into the folded corner), with "Nothing on the list." (Caveat 600 23px `#78716C`)
on the first line and "(add what you need above)" (Caveat 600 19px `--text-muted`) on the
next, each sitting on its line.

### Loading and error states

Approved on the "Loading and error states" board. When each appears is as built today.

**App starting** (before the session is known): centred on the lined paper, the logo
note (64px, with its folded corner in the theme's fold color) gently bobbing (rotates −4°
to +3° and lifts 6px, 1.6s, ease-in-out, looping) above a handwritten "Loading…" (Caveat 700
28px, `--text-muted`) whose three dots appear one after another (1.2s loop). `role="status"`.

With animations off (see "Settings page"), the logo holds still and "Loading…" shows all
three dots. Placeholder notes (below) hold still at a steady 60% instead of pulsing.

**A list loading** (Home, a chores tab, a list tab, the Day view): instead of "Loading…",
three **placeholder notes** shaped like task notes: the theme's note color with the folded
corner and alternating tilts, 70px tall, an empty dashed circle (2px dashed, `--text` at 30%)
where the check goes, and two rounded bars where the name (12px tall, `--text` at 16%) and
details (8px, `--text` at 10%) go, at different widths. They pulse (opacity 0.45 ↔ 0.8,
1.4s), each starting 0.2s after the one before. They're `aria-hidden`; a visually hidden
`role="status"` says what's loading ("Loading your tasks").

**A list couldn't load:** a white index card (like the Warning dialog), rotated +0.8°, with a
2px red line along its top (`rgb(239 68 68 / 0.45)`) and red tape (`#F87171`) at the top-left
reading **COULDN'T LOAD**. Inside: a handwritten heading (Caveat 700 26px), e.g. "Your tasks
didn't load.", a plain explanation (Inter 13px `#44403C`), e.g. "Check your connection.
They'll appear here as soon as it's back.", then the technical message small (11.5px
monospace, `#78716C`), and a note-colored **Try again** sticker. **Try again is new:** it
retries loading that list. `role="alert"`.

**The database needs updating:** the same card, rotated −0.6°, with an orange top line
(`rgb(251 146 60 / 0.6)`) and orange tape (`#FB923C`) reading **NEEDS UPDATING**: heading
"The database needs updating." and the instruction to run the newest file in
`supabase/migrations` (the folder name in a small grey code box), then reload. No Try again.

**A field needs fixing** (in a Form dialog): the field's pen line turns red (2px `--danger`,
solid even where it's normally dotted), and the message goes on the **next line** of the
grid, handwritten in red (Caveat 700 21px, `--danger`) after a small "!" circle (16px).
For a schedule row, the message sits under the value, aligned right. Keep `aria-invalid` and
`aria-describedby` pointing at the message.

**Saving a form failed:** just above the button row, a light red card (`#FEE2E2`, 2px `--text`
border, hard `3px 3px 0` shadow, rotated −0.8°) with red tape reading **COULDN'T SAVE** and
the message (Inter 13px), e.g. "Your changes are still here. Check your connection and press
Save again." It matches the error message (toast). `role="alert"`.

The setup page ("Almost there", shown only when the app isn't configured) follows the
sign-in page's look once that's designed.

### Sign-in page

Approved on the "Sign in" boards. Always in **neon yellow** (the theme isn't known before
sign-in), unless this device already has a saved theme, in which case use that.

- **Page:** the lined paper with the margin line. A column (side padding as the app, up to
  about 360px wide on desktop), starting two lines down.
- **Logo:** the logo note (56px, rotated −6°, small drop shadow, with its folded corner) next
  to the wordmark "task**master**" (Inter 700 34px, letter-spacing −1px, "master" in the ink).
- **Tagline:** "Your chores, on every device." handwritten (Caveat 700 24px, `--text-muted`),
  centred, sitting on a paper line.
- **Form:** a large sticky note (neon yellow, rotated −1°, beige masking tape at the top
  centre, folded corner, note drop shadow), 40px below the tagline. Inside: **Sign in** as a
  handwritten heading (Caveat 700 32px); **Email** and **Password** as Form-style fields
  (Inter 13px semibold label, the value in Inter 16px on a 2px `--text` pen line, no box);
  and a **white Sign in sticker** at the right (Caveat 700 25px, 46px tall), which reads
  "Signing in…" while it works.
- **Wrong email or password:** both pen lines turn red and, above the button, the red
  handwritten message with the "!" circle (as for field errors): "Wrong email or password.
  Try again." Show that wording instead of the sign-in service's "Invalid login
  credentials"; other errors show their own message the same way. `role="alert"`.
- **Setup page** ("Almost there"): the same page, with the note holding the setup
  instructions instead of the form.

### Settings page

Approved on the "Settings (phone)" and "Settings (desktop)" boards. A page of its own (e.g.
`/settings`), not a tab.

**Getting there**
- **Phones:** the colored dots stay in the top bar. **Sign out** is replaced by a **cog**
  (24px, hand-drawn style: `#D6D3D1` fill, 1.6px `--text` outline, a paper-colored centre,
  tilted −8°) as a link with a 44px tap area, `aria-label="Settings"`. On the Settings page
  it gets `aria-current="page"`. The bottom tab bar stays, with no tab highlighted.
- **Desktop:** the Theme button stays. **Settings** (an 18px grey cog and "Settings", Inter
  14px) takes Sign out's place on the right. While you're on the page it gets the same small
  sticky-note highlight as the active nav link.

**Paper:** unlike other pages, the lines start right under the top bar and **scroll with the
content**, so every row stays on a line. Give the top bar a fixed height (52px on phones,
58px on desktop), start the 32px rule tiles under it, and let them scroll
(`background-attachment: local` or the lines drawn on the scrolling element).

**Layout:** everything is built from whole 32px lines, with text sitting just above its line
(as in the Form dialog):
- Page heading "Settings" (Caveat 700 42px on phones, 46px on desktop) in a two-line block.
- Each **section heading** (Caveat 700 32px) is a two-line block, so there's always an empty
  line above it.
- Each **setting** is a label line (Inter 14px semibold), its control line(s), and an
  optional **hint** line (Inter 12.5px `--text-muted`, kept short enough for one line).
- **Choices** are handwritten options (Caveat 700 22px, `--text-muted`, 32px tall, 44px wide
  at least) with the **hand-drawn loop** around the current one in the theme's ink, which
  draws on when picked (as in the schedule pickers). Each group is a radiogroup.
- **Stickers** (Install, Sign out) sit in the middle of a two-line block.
- **Phones:** labels above their controls, content padding as on other pages. **Desktop:** a
  760px column inside the usual 1040px content column; labels in a 200px column on the left,
  controls on the right (16px gap).

**Sections and settings**

1. **Look and feel**
   - **Note color:** the six themes as mini sticky notes (56px on phones in a 3×2 grid, 64px
     on desktop in one row of six), each with its fold, its own tilt and its name (Caveat 700
     20px) on the line under it. The current one has the ink tick. Each block is four lines
     tall. A radiogroup, like the desktop picker card.
   - One empty line.
   - **Animations: on · off.** Hint: "Starts out matching your device's setting."
2. **Calendar:** **Week starts on: Sunday · Monday.** Hint: "For the calendar's month and
   week views." The month and week views start on the chosen day.
3. **Shopping lists:** **Bought today clears: at midnight · after 12 hours · after 24
   hours.** Hint: "Purchase history is kept either way." It only changes how long ticked
   items stay on the receipt; the heading stays "Bought today".
4. **The app:** **Install Taskmaster** (white sticker). Hint: "Adds Taskmaster to your home
   screen." Show it only where the browser offers installing (Stage 6).
5. **Account:** the email (Inter 15px), **change password** (handwritten, theme ink),
   then **Sign out** (white sticker) and **delete account…** (handwritten, `--danger`).
   Change password and delete account come with Stage 7. Until then, leave them off.

Leave off anything that isn't built yet rather than showing it greyed out.

**Saving:** all of these are saved **on each device**, like the theme, and apply straight
away (no Save button).

**Animations on/off**
- Until someone changes it, it **follows the device** (`prefers-reduced-motion`): reduce
  motion on means animations off. Once changed in Settings, the saved choice wins.
- Set it on `<html>` as `data-motion="on" | "off"`, before the first paint like the theme.
- **Animations off** gives the behaviour this spec calls "Reduce motion" everywhere (stamp,
  ticks, glides, toasts, loops) plus the still loading screens. Write those rules against
  `[data-motion='off']` instead of the media query, so the setting controls them.

### Desktop layout

Approved on the "Desktop — Home", "Desktop — Chores tab" and "Desktop — Groceries tab" boards.
Use it from the app's existing desktop breakpoint (where the bottom tab bar gives way to nav
in the top bar). Below that, everything is as on phones.

- **Top bar:** one row (wrapping if it has to), padding `10px 24px`: the logo (28px) and
  wordmark (Inter 700 18px), then the **nav** (Home, Chores, Calendar: 18px icon and Inter
  14px label, padding `7px 12px`, 6px apart, the active one on a small sticky note as in
  "Bottom tab bar"), then the **Theme** button and **Settings** on the right.
- **Content column:** max 1040px wide and centred, padding `22px 24px 48px 40px` (26px on top
  on Home). The red margin line (2px, `rgb(239 68 68 / 0.35)`) runs the full height 22px from
  the column's left edge.
- **Page headings:** Caveat 700 46px.
- **Notes grid** (Home and Chores): `grid-template-columns: repeat(auto-fill, minmax(280px,
  1fr))`, gap **34px** between rows (room for the tape) and **28px** between columns,
  `align-items: start` so a note that opens its steps doesn't stretch its neighbours. The
  notes are the phone task notes (min 104px tall), tilted in turn by −0.6°, 0.5°, −0.3°, 0.6°,
  −0.5°.

**Home:** "Coming up" with the date (Inter 14px `--text-muted`) at the far right on the same
baseline. 12px below, one row: the summary line (Inter 14px medium) on the left and the
shopping list tags on the right (wrapping under it if there isn't room). The notes grid 40px
below. **Completed** (Inter 15px bold with its count badge) 44px under the grid, then the done
notes in the same grid 26px below it.

**Chores:** the category tabs as on phones (Caveat 23px, padding `4px 14px 2px`). The heading
row 22px below: the category name, then **+ Add task** (sticker) right after it, and
**Rename** / **Delete** (Inter 14px) pushed to the right edge. The notes grid 38px below, and
Completed under it as on Home. Steps open inside their note, as on phones.

**Groceries (and any shopping list tab):** the heading row without + Add task. Then two
columns, `minmax(0, 1.35fr) minmax(0, 1fr)`, 44px apart, 30px below the heading:

- **Left, the list:** the add field (Caveat 26px, a 44px Add sticker), then **On the list**
  22px below it (rows 44px, names Caveat 26px, notes Inter 13px, box 21px).
- **Right, around the list** (starting 8px lower, 16px between items): the planned shop
  note(s), tilted +0.6°; **plan a shop**; **Probably time again**, tilted −0.5°; the **receipt**,
  78% of the column wide, tilted +1° (the other way from phones).

Ticking works as on phones: the item leaves the left column and lands on the receipt in the
right one.

### Not designed yet

Nothing right now. Anything new (a new screen or a new kind of control, such as the Stage 6–8
pages) gets a mockup approved before it's added here.

## Theme switching

- Neon yellow is the default.
- Apply a theme with an attribute on `<html>`: `data-theme="yellow" | "green" | "blue" |
  "pink" | "orange" | "purple"`. Each theme only sets `--note`, `--fold` and `--ink`; every
  component reads those, so no component needs to know which theme is on.
- **Phones: colored dots in the top bar.** A row of six round swatches (20px, 5px apart,
  each the theme's note color with a 2px white ring and a small shadow; the current one ringed
  in `--text`) between the wordmark and **Sign out**. Each is a real button (44px tap area)
  labeled e.g. "Mint green theme", in a `role="group"` labeled "Theme color". If the bar is
  too narrow for all of it, drop the dots to 18px and the gaps to 3px.
- **Desktop: a Theme button with a picker card** (approved on the "Desktop Home" board). In
  the top bar, left of **Sign out**: a button with a tiny sticky note in the current color
  (18px, tilted −4°, small shadow) and "Theme" (Inter 14px semibold), `aria-haspopup` and
  `aria-expanded`. It opens a small white card under it, aligned to its right edge: rotated
  +0.6°, beige masking tape at the top centre, a drop shadow, 272px wide. Inside: "Note color"
  handwritten (Caveat 700 24px), then the six themes in a 3×2 grid, each a **mini sticky
  note** (46px, its folded corner, its own slight tilt, small shadow) with its name under it
  (Caveat 700 18px; `--text` for the current one, `--text-muted` for the others). The
  current one has the hand-drawn ink tick (in that theme's ink) on the note. It's a
  radiogroup; picking a color switches the theme straight away and leaves the card open.
  Escape, clicking outside or the Theme button closes it.
- **Decided: the theme is saved on each device** (as built; see PROGRESS.md), like the other
  remembered settings. Apply it before the first paint so the app doesn't flash the default
  yellow.
- The **Settings page** also has the large form of the picker (see "Settings page"). All
  three (dots, card, Settings) change the same setting.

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
- Tilts stay small (±0.6° on anything you read). Every animation turns off with the
  **Animations** setting, which starts out following `prefers-reduced-motion` (see
  "Settings page").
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
Chores and Shopping list boards, Theme colors, the dialog boards and the message boards), plus the Groceries tab, the Edit item and Plan a shop dialogs, the three Desktop boards, the two Settings boards, "Desktop — dialog sizes", and "Full motion vs reduced motion". The board titled "First concept" is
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
- **2026-12-07:** Calendar approved: wall-calendar card, sticky notes for due and done,
  pencilled-in set dates and estimates ("?"), mini stamp, "+N more", and the Day view on the
  line grid. Completing a task: stamp first, then it glides to Completed.
- **2026-12-07:** Steps approved: handwritten counter, steps on ruled lines with hand-drawn
  boxes, ink tick and pen strike, "(this time)" in pencil, quick add with handwritten picks,
  step options and removing in the Form dialog. Schedule values in the Form dialog are
  handwritten. "+ add step" is handwritten everywhere.
- **2026-12-07:** Empty states approved: stamps (ALL CAUGHT UP / ALL DONE / ALL BOUGHT) in
  Bebas Neue with a speckled check and words, blank sticky notes for getting started, a
  dashed outline for a tab's first task, and pencil for quiet moments.
- **2026-12-07:** Shopping list items use the hand-drawn box, ink tick and pen strike from
  steps, instead of plain checkboxes.
- **2026-12-07:** Theme picker approved: colored dots in the top bar on phones, a Theme button
  that opens a card of mini sticky notes on desktop.
- **2026-12-07:** Loading and error states approved: bobbing logo while the app starts,
  pulsing placeholder notes while a list loads, index cards for "couldn't load" (with a new
  Try again) and "needs updating", handwritten red field messages, and a "couldn't save" card.
- **2026-12-07:** Sign-in page approved: logo and handwritten tagline on lined paper, the form
  on a taped yellow sticky note with a white Sign in sticker, red handwritten error.
- **2026-12-08:** Groceries pass approved: planned shops as task notes with "plan a shop"
  under them, Bought today as a till receipt with a torn edge, and the List item and Plan a
  shop dialogs on the line grid ("forget item…" replaces the Forget warning card).
- **2026-12-08:** Desktop layout approved for Home, Chores and shopping lists: one-row top bar,
  a 1040px column with the margin line, a wall of sticky notes in a grid, and two columns for
  shopping lists. Removed from "Not designed yet", except dialog sizes.
- **2026-12-08:** New shared "Ticking a hand-drawn box" animation for every hand-drawn box:
  the box gives, the tick draws, a fast pen strike with a slight overshoot, a small jolt and
  an ink dot. Shopping list items then fold away and drop onto the receipt. This replaces
  the gentler step tick from 2026-12-07.
- **2026-12-09:** Settings page approved (phone and desktop): look and feel (large color
  picker, animations on/off), week start, when Bought today clears, install, account. A cog
  replaces Sign out in the top bar; Sign out moves to Settings. Settings' lines scroll with
  the page. Theme saving decided: on each device. New Animations setting that starts out
  following the device's reduce-motion setting, and still loading screens when it's off.
- **2026-12-09:** Dialog sizes at desktop width approved (Form 480px from the top, Small
  400px and Warning 420px centred). "Not designed yet" is now empty.
