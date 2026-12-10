# Design review

Notes from comparing the app against [DESIGN.md](DESIGN.md). DESIGN.md is the source of
truth; this file lists where the build currently differs from it. Fix these as part of the
restyle steps in PROGRESS.md, then tick them off here.

## Review 2: 2026-12-09

Checked in the running app (`npm run dev`), signed in as the test account, at phone size
(375×812) and desktop size (1280×900), after steps 2c and 5 to 15 of "New design". I added
test items, a planned shop and a task with steps, ticked and completed things, opened every
kind of dialog, tried the settings (including animations off), and then removed everything
I'd added.

**Matches the spec well:**
- **Sign-in page.**
- **Ticks:** the shared tick on steps and list items. Every timing and curve matches the
  table (give, draw, the 120ms strike, the jolt, the ink dot).
- **Moving to the receipt:** the row folds at 520ms and lands on the receipt with the
  print-in.
- **The receipt:** torn mask, drop shadow, 84% / 78% width, +1° on desktop, grey boxes and
  resting ink dots. Unticking unfolds the item back onto the list.
- **Task notes:** the stamp and glide to Completed, the toast, the big ALL DONE / ALL BOUGHT
  stamps, the dashed "Add your first task", the planned shop note and "plan a shop" (no +).
- **List item dialog and Plan a shop dialog:** both sit exactly on the 30px grid, including
  "forget item…".
- **Calendar:** month view on phone and desktop. Week start works.
- **Settings:** phone and desktop. The 32px grid and lines start under the top bar and
  scroll with the page, the cog is grey, and Install is left off.
- **Animations off:** it works everywhere I tried. Ticks are instant, items move at once,
  and there's no stamp thunk. It starts out following the device, and the setting is
  saved on this device.
- **Desktop layout:** the top bar, the 1040px column with the margin line, the heading row
  with + Add task beside the name, and the two columns on Groceries.
- **Desktop dialog sizes:** Form is 480px wide, 56px from the top and sized to its content.
  Small is 400px and Warning 420px, both centred.

### To fix

- [x] **A scrollbar shows under the category tabs on phones.** The tab strip is 3px wider
  than its box (338px in 335px, from the active tab's tilt and shadow), so its
  `overflow-x: auto` shows a thin scrollbar. With the dashed line and the paper rule, it
  reads as a heavy grey bar under the tabs. Give the strip a few px of padding (or hide its
  scrollbar) so it only scrolls when the tabs really don't fit.
- [x] **Form dialogs on phones jump as they grow.** On phones the task form and the item
  form are centred and only as tall as their content, so the whole dialog shifts up each
  time a step line is added. The spec has them nearly full screen on phones (14px side
  margins; they're 19px now), with the button row at the bottom. Content-sized is only for
  desktop.
- [x] **The date in "When did you do …?" is the browser's raw date field.** It shows
  "2026-12-09" with the browser's own calendar icon. The spec shows the date written out
  ("Wed, Dec 9, 2026") on the pen line with our calendar icon at the end, and the native
  picker can still open behind it.

### Small things

- [x] **Double line under the desktop top bar.** A paper rule sits a few px under the top
  bar's border on Home, Chores and Calendar, so it looks like two lines. Start the rules
  under the bar, as Settings already does, or nudge them so a rule doesn't sit right
  against the border.
- [x] **Settings cog isn't tilted.** It should be rotated −8° in the phone top bar.
  *(It is rotated −8°; checked in the browser. With eight even teeth, 8° barely shows.)*
- [x] **Settings, Account:** the email has no "Email" label. On desktop the left column is
  empty there.
- [x] **"forget for good" is underlined.** The spec has plain handwriting in `--danger`.
  On phones, the pencilled line under it ("no more suggestions, and its history goes
  too") wraps onto a second line, off the grid. Let it take two full lines, or shorten it
  to "no more suggestions; history goes too".

### Review 1 items

- [x] Steps and list items use the hand-drawn box, ink tick and pen strike (step 2c).
- [x] Empty states, loading and error states, and the sign-in page got steps (9 to 11), and
  Bebas Neue is in.
- [x] The desktop layout was designed and built (step 12).
- [x] Steps counter running off the note: I didn't see it clip ("0/3 steps" on Vacuum
  fits). I didn't have a task with a long meta line to try, so it's still worth checking
  with a long name and due text.
  *(Checked on a phone with a two-line name, "12 days overdue" and "Every 3 weeks on Friday":
  the meta line wraps and the counter stays on the note.)*
- [x] Stray ruled line on notes without steps: I didn't see one on the planned shop note.
  Check it on a regular task without steps.
  *(Checked: the only rule is the line "+ add step" is written on, as the spec has it.)*

## Review 1: 2026-12-07

Checked from the latest screenshots in `e2e/screenshots` (phone and desktop) and the styles,
after steps 1, 2, 2b, 3 and 4 of "New design". The Undo message, dialogs, the task form, the
calendar and the theme picker weren't reviewed: they're later steps and still have the old
look, as expected.

**Matches the spec well:** theme tokens and `data-theme`, bundled Caveat and Inter, the lined
paper (drawn as repeating tiles), task notes (see-through folded corner, drop shadow,
alternating tilt), urgency tape, the dashed check circle, the DONE stamp and the
stamp-then-glide to Completed, category tabs, sticker buttons, the top bar logo and wordmark,
the nav highlight, the shopping list note, the "Probably time again" card and the list tags on
Home.

### To fix

- [ ] **Steps counter runs off the note on phones.** On Groceries and Vacuum (Home and a
  chores tab), "1/4 steps" at the end of the meta line is clipped by the note's right edge.
  Let the meta line wrap so the counter goes onto the next line when it doesn't fit; never
  clip text on a note.
- [ ] **Stray ruled line on notes without steps.** Notes with no steps (e.g. Take out
  recycling, Clean bathroom, Wash windows) show a faint ruled line across the bottom, under
  "+ add step". Ruled lines belong only under actual steps ("Steps on a task note").

### Check when building step 2c (steps)

- [ ] The steps counter's arrow is a plain ">" chevron; it should be the hand-drawn arrow
  (12px, 3.2px stroke) that points down when open.
- [ ] Steps use plain square checkboxes; they should be the hand-drawn box with the ink tick
  and pen strike.

### Spec changes since step 4 was built

- [ ] **Shopping list items now use the hand-drawn box** (with the ink tick and pen strike)
  instead of plain checkboxes. See "Shopping list tab" in DESIGN.md. Do this with step 2c,
  since it shares the same parts.
- [ ] New sections were added after the plan in PROGRESS.md was made: **Empty states**,
  **Loading and error states** and the **Sign-in page**. Each needs a step (or to go into an
  existing one). Empty states use a new font, Bebas Neue: bundle it like Caveat and Inter
  (`@fontsource/bebas-neue`).

### Not designed yet

- ~~**Desktop layout**~~: designed on 2026-12-08 and built in step 12.
