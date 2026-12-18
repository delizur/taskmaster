# Taskmaster progress

This file tracks what has been built, what's coming next, and how to check that each feature
works. It's updated alongside every change. Setup instructions are in [README.md](README.md).

**Current status:** Stage 3 (homepage) is complete, along with collapsible steps, editable
completion dates, steps that can change from one time to the next with a quick "Add step"
button, a placeholder logo, and Stage 4a (one-off tasks and fixed schedules). **Stage 4b
(shopping lists), reordering tabs by dragging, Stage 4c (planned shops) and Stage 5 (the
calendar) are built and in review.** All 78 browser tests and 198 unit tests pass against the
Supabase project, with migrations up to 0009. **The new look
from [DESIGN.md](DESIGN.md) is being put in, one step at a time (see "New design" below);
steps 1 to 4 (colors, paper, task notes, the DONE stamp and its glide, tabs, top bar,
sticker buttons, the shopping list) are done, and steps 2c (steps on task notes), 5
(toasts), 6 (dialogs), 7 (the theme picker), 8 (the calendar), 9 (empty states), 10
(loading and error states), 11 (the sign-in page), 12 (the desktop layout), 13 (the new
tick, and list items folding onto the receipt), 14 (the Settings page) and 15 (the
Groceries dialogs) are in review, with fixes from re-reading DESIGN.md.** **Stage 6 (the
installable app) and Stage 6b (working offline, both parts) are built and in review;** part 2
needs migration 0008. **Stage 7 (accounts: 7a creating an account, confirming it and
forgot password; 7b Continue with Google; 7c change password and delete account) is done and
live,** with the privacy page; migration 0009 is run. **Settings and icon touches (below)
are in review.**

## Database migrations

Run each file in the Supabase SQL Editor once, in order. When an update adds a new file, run
only that one.

| File                                                                         | Added in | What it does                                                                          |
| ---------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| [0001_init.sql](supabase/migrations/0001_init.sql)                           | Stage 1  | Tables, per-user security, live sync, default categories for new users                |
| [0002_complete_task.sql](supabase/migrations/0002_complete_task.sql)         | Stage 2  | Completing and undoing a task in a single transaction                                 |
| [0003_completion_history.sql](supabase/migrations/0003_completion_history.sql) | Stage 2  | Completions remember the schedule they replaced (undo from any device) and the due date they satisfied |
| [0004_completion_date.sql](supabase/migrations/0004_completion_date.sql)     | After Stage 3 | Changing the day a task was done, with the next due date following it           |
| [0005_one_offs_and_fixed_schedules.sql](supabase/migrations/0005_one_offs_and_fixed_schedules.sql) | Stage 4a | One-off tasks (no repeat, optional due date) and repeating tasks on fixed dates |
| [0006_shopping_lists.sql](supabase/migrations/0006_shopping_lists.sql)       | Stage 4b | Shopping list tabs, their items and purchase history. Existing tabs stay chores tabs; new accounts get Groceries as a list |
| [0007_reorder_categories.sql](supabase/migrations/0007_reorder_categories.sql) | After Stage 4b | Saving a new tab order in one go |
| [0008_offline_ids.sql](supabase/migrations/0008_offline_ids.sql)             | Stage 6b | Completions and list items made offline keep the id they were given on the device |
| [0009_delete_account.sql](supabase/migrations/0009_delete_account.sql)       | Stage 7c | `delete_my_account()`: deletes the signed-in account, and with it everything of theirs |

If you see "The database needs updating" in the app, a migration hasn't been run yet.

**One-off script:** [convert_tab_to_list.sql](supabase/scripts/convert_tab_to_list.sql) turns an
existing chores tab (e.g. Groceries) into a shopping list. Run migration 0006 first. PART 1
only previews the items it would make; PART 2 converts the tab, deleting its tasks and their
history. Each task's steps become items: unticked steps go on the list, ticked ones are
remembered for adding again.

## Changes made

### Stage 1: setup, sign-in and categories
- React + TypeScript + Vite app, with data stored in Supabase and synced live between devices.
- Sign-in with email and password. Users are created in the Supabase dashboard until public
  sign-up arrives (Stage 7).
- Navigation: Home, Chores and Calendar. It's a bottom tab bar on phones and a top bar on desktop.
- Category tabs on the Chores page: add, rename and delete. Deleting also deletes the category's
  tasks, after a confirmation that says how many. Names are unique, ignoring case.
- New users start with Groceries, Laundry and Cleaning.

### Stage 2: tasks, recurrence and urgency
- Tasks inside each category, with a name, an interval (every N days, weeks or months), a
  first due date (blank means today), optional steps and optional notes. Edit and delete from
  the task's Edit button.
- Urgency colors with text labels, based on how much of the interval is left:

  | Color  | Label     | When                                     |
  | ------ | --------- | ---------------------------------------- |
  | Green  | On track  | More than 50% of the interval remains    |
  | Yellow | Coming up | 25–50% remains                           |
  | Orange | Due soon  | Less than 25% remains, including the due date |
  | Red    | Overdue   | The due date has passed                  |

- Completing a task (the round check button, or ticking its last step) starts the next cycle
  from today and unchecks all steps. A toast confirms the next due date and offers Undo.
- Completed tasks stay visible for the rest of the day, crossed off under **Completed** at the
  bottom of the category. Tapping the green check un-completes a task, from any device. The
  next day it returns to the main list at its next due date.
- Changing a task's interval moves its due date to one interval after it was last done, until
  you pick a date yourself.
- Colors update at midnight and when you return to the app.

### Testing setup and fixes (after Stage 2)
- **Browser tests** with Playwright (`npm run test:e2e`): tests that click through
  categories, tasks, urgency, completing, undo, steps, editing and live sync in a real
  browser, signed in as a separate test account. `npm run screenshots` captures
  every screen at phone and desktop sizes for layout review.
- `npm run check` runs the type check, lint, unit tests and build in one go.
- Fixed: after the app's code changed while it was open, it could keep using stale storage
  code ("repository.listCompletions is not a function"). The page now reloads itself
  when that code changes.
- Fixed: a broken stylesheet for completed task cards that stopped the app loading.
- Fixed: **Sign out** signed you out on every device. It now signs out only the current one.
- Restored the missing `.env.example` template.

### Stage 3: homepage
- **Home** lists tasks from every category that are overdue or due within the next 7 days,
  sorted by due date: the most overdue first, then soonest due. Tasks due the same day are
  sorted by name. Each keeps its urgency color.
- A summary line under the heading, e.g. "1 overdue · 1 due today · 2 more in the next 7 days
  · 3 due later". "Due later" links to Chores.
- Each task shows its category, which links to that category's tab.
- Tasks can be completed, un-completed, have their steps ticked and be edited right from
  the homepage. Today's completed tasks appear crossed off under **Completed**, as on the
  Chores tab.
- Empty states: "No chores yet" (with a link to Chores), "Nothing is due in the next 7 days",
  or "All caught up" if you've already done today's tasks.
- 3 new browser tests and 5 new unit tests.

### Collapsible steps (after Stage 3)
- Tasks with 2 or more steps start with their steps hidden. The "1/3 steps" counter on the
  card becomes a button with an arrow that shows or hides them, so progress stays visible
  while they're hidden.
- Each task remembers being expanded on that device, so a checklist you're working through
  stays open. Tasks with a single step always show it.

### Changing when a task was done (after Stage 3)
- A completed task's "Done today" label is now a button (with a pencil). It opens
  "When did you do …?", where you can pick an earlier day, e.g. if you did it yesterday but
  only ticked it off today. The dialog previews the new next due date as you pick.
- The next due date is counted from the day you pick. Undo still restores the schedule from
  before the task was completed.
- The date can't be in the future, or before the previous time the task was done.
- The **Completed** section now means "ticked off today": a task you ticked off today but
  dated yesterday stays there for the rest of the day, labelled "Done yesterday".
- On the calendar (Stage 5), a completion will show on the day it was done.
- 3 new browser tests and 1 new unit test. Needs migration 0004.

### Steps that change each time (after Stage 3)
For repeating tasks whose list changes, e.g. groceries every week with a different list.
No database migration needed.
- Each step is either **every time** (the usual steps) or **this time only**. Steps that are
  only for this time show a small "this time" tag on the card.
- When a task is completed, the next time starts with the usual steps, all unticked. Steps
  that were only for this time are left behind, and earlier times keep the list they had.
  Undo brings back this time's full list.
- **Add step** on the card: under the last step, or next to the due date on a task without
  steps. Type a step and press Enter to add it; the field stays open for the next one, and
  "Done" closes it. A menu beside it chooses "This time only" (the default) or "Every
  time". Each task remembers the last choice on that device.
- In **Edit**, every step has an "Every time" / "This time" menu, so you can change your
  mind later. Removing a usual step asks "Just this time" (it's shown as skipped, with a
  Restore button, and comes back next time) or "Every time" (gone for good). A step added in
  the same edit is removed without asking.
- Steps skipped this time aren't shown on the card or counted, so ticking the rest still
  completes the task.
- Fixed: steps ticked or added in quick succession are now saved in order, and completing
  a task waits for those saves to finish first.
- 3 new browser tests and 10 new unit tests.

### Logo (after Stage 3)
- A placeholder logo, a white check mark on an indigo square, sits to the left of the name
  in the top bar and on the sign-in page. It's also the browser-tab icon, replacing Vite's
  default lightning bolt ([public/favicon.svg](public/favicon.svg)). A proper logo comes later.

### Stage 4a: one-off tasks and fixed schedules
Needs migration 0005.
- The task form has a **Repeats / One-off** switch.
- **One-off:** no interval, and the due date is optional ("Leave blank for no due date").
  - With a due date it has an urgency color, from the day it was added to its due date, and
    appears on the homepage like any task. Without one it has a grey edge, says "No due
    date", and appears only in its tab; the homepage summary counts it as "N with no due
    date".
  - Done: crossed off under **Completed** for the rest of the day ("“Fix tap” done.", with
    no next due date), then it leaves the list. It stays in the history for the calendar.
    Un-completing puts it back.
- **Count from** (repeating tasks): "When it was last done" (as before) or **Fixed dates**.
  - Fixed dates repeat from the first due date, e.g. "Every Tuesday", "Every 2 weeks on
    Saturday", "Monthly on the 15th". The form previews this under the date, and cards show
    it in place of "Every week".
  - Completing moves the due date to the next date on the schedule after both the due date
    and the day it was done. Doing it late or early doesn't move the schedule, and missed
    dates don't pile up. Monthly schedules on the 29th to 31st keep that day in longer months.
  - Changing the interval of a fixed task doesn't move its due date; changing the due date
    moves the schedule to that day.
  - Changing when it was done (the "Done today" button) keeps fixed dates too.
- If the database is missing a migration, the app now says "The database needs updating"
  instead of "Couldn't load your tasks".
- 5 new browser tests and 25 new unit tests.

### Stage 4b: shopping lists
Needs migration 0006.
- **New category** has a **Chores / Shopping list** switch. A list tab shows a list instead
  of tasks.
- **Adding:** type an item and press Enter. Things bought before are offered as you type.
  Adding something already on the list says so; adding something bought before puts it back
  on the list rather than adding it twice.
- **On the list:** newest first. Tick an item off when it's bought: it moves to **Bought
  today**, crossed off, until the end of the day. Unticking puts it back. The ✕ button takes
  it off the list without counting it as bought.
- **Probably time again:** an item that has been off the list for as long as it usually lasts
  is suggested, never added by itself. **Add** puts it on the list; **Not yet** hides the
  suggestion for half of how long it usually lasts (at least a day). Suggestions have an
  edit button too, for when one comes too soon.
- **How long an item lasts** is learned from when it was bought (the middle of its last few
  gaps, once it's been bought 3 times), or set by hand in the item's edit dialog ("Usually
  need it again after"). What you set wins over what's learned.
- **Edit dialog** (pencil button): name, note (e.g. "2L, semi-skimmed", shown next to the
  name) and how long it lasts. **Forget** deletes the item and its purchase history after
  confirming.
- **Home** shows each list with something on it or to suggest, e.g. "Groceries: 5 items ·
  2 probably needed again", linking to the tab.
- Deleting a list tab warns how many items (and their purchase history) go with it.
- Existing tabs are untouched; [convert_tab_to_list.sql](supabase/scripts/convert_tab_to_list.sql)
  converts one if you want (see Database migrations).
- 5 new browser tests and 15 new unit tests.

### Reordering tabs (after Stage 4b)
Needs migration 0007.
- Tabs can be dragged into a new order: with a mouse, or on a touch screen by pressing and
  holding a tab first (a plain swipe still scrolls the tabs). With a keyboard: focus a tab,
  press Space, move it with the left and right arrow keys, and press Space to drop it or
  Escape to cancel. Screen readers are told how to do this and hear each move.
- The new order shows straight away and is saved in one go, syncing to other devices; the
  shopping lists on Home follow it. If saving fails, the tabs go back and a message says why.
- Dropping a tab doesn't open it; a plain click or Enter still does. A long press doesn't open
  the phone's link menu.
- Uses the dnd-kit library (mouse, touch and keyboard dragging).
- The pop-up messages area is now called "Notifications" for screen readers, so it isn't
  confused with the drag announcements.
- 2 new browser tests and 3 new unit tests.

### Stage 4c: planned shops
No migration needed: a planned shop is a task kept in a list tab.
- A list tab has a **Plan a shop** button. Its form is the task form without steps: the name
  starts as "<list> shop", **Once** (the default) needs a **Date**, and **Repeats** works like a
  repeating task, counting from **fixed dates** by default (e.g. every Saturday).
- Planned shops show above the list as cards, with their date, urgency color, schedule ("Once"
  or e.g. "Every Saturday") and how much is on the list ("2 items on the list"), kept up to
  date as items are added and ticked off.
- They appear on **Home** with the rest of the week's chores, linking to their list. They'll
  appear on the calendar in Stage 5.
- Completing a shop works like a task (crossed off under Completed for the day, kept in the
  history; a repeating one moves to its next date). The items on the list are left as they
  are; tick them off as you buy them.
- Deleting a list tab warns that its planned shops go too.
- 2 new browser tests and 3 new unit tests.

### Stage 5: calendar
No migration needed.
- The **Calendar** tab has **Month**, **Week** and **Day** views, with previous/next buttons and
  **Today**. The view and date are kept in the address, so a reload or the back button keeps
  your place. Weeks start on your language's first day of the week (Monday or Sunday).
- What each day shows:
  - **Due:** each task's current due date, in its urgency color. A task that's overdue shows
    on the day it was due and on today, in red.
  - **Coming up:** later repeats. Fixed dates (e.g. bins every Tuesday) and repeating shops
    show their exact dates. Tasks counted from when they were last done show **estimated**
    repeats (dashed, grey), "if it's done on time", since they move with the day it's done.
  - **Done:** completions, crossed off on the day they were done, including finished one-offs
    and shops.
  - **Missed:** a fixed date that passed with nothing done for it, crossed out in grey. Dates
    before the schedule started (or was last moved) aren't counted.
  - One-offs without a due date stay off until they're done; shopping list items never show.
- **Month:** a grid with the first few tasks on each day (colored dots on phones). Choosing a
  day opens it in the **Day** view; choosing a task opens its edit window.
- **Week:** a column per day (a row per day on phones). As in the month, choosing a day opens
  it and choosing a task opens its edit window.
- **Day:** due tasks and completions are full cards: tick off, un-tick, edit, or change the
  date a completion was done ("Done today ✎"). Repeats and missed dates are simpler cards that
  can be edited.
- Built with date-fns rather than FullCalendar, since everything on it is all-day.
- 3 new browser tests and 15 new unit tests.

### Clicking outside a dialog (after Stage 5)
- Clicking outside any dialog (edit task, new category, edit item, and so on) closes it like
  **Cancel**, without saving. A click that starts inside it, such as selecting text in a field
  and letting go outside, doesn't close it.
- 1 new browser test.

### New design (from DESIGN.md)
The whole app is being repainted as sticky notes on lined paper, for everyone. It goes in
step by step, each reviewed before the next:

| Step | What | Status |
| ---- | ---- | ------ |
| 1 | Colors, fonts and the lined paper | Done |
| 2 | Task notes, the check circle and the DONE stamp | Done |
| 2b | Moving to Completed: the note waits for the stamp, then glides into place | Done |
| 2c | Steps on task notes: handwritten counter, hand-drawn boxes, ink tick and pen strike, "(this time)" in pencil, the quick add with handwritten picks | In review |
| 3 | Category tabs, top bar with the new logo, bottom tab bar, "sticker" buttons | Done |
| 4 | Shopping list and the list tags on Home | Done |
| 5 | Toasts | In review |
| 6 | Dialogs: warning and small ones first, then the task form, its schedule pickers and step options | In review |
| 7 | Theme picker | In review |
| 8 | Calendar: the wall-calendar card, small notes and pencilled-in entries, the mini stamp, the day view on the line grid | In review |
| 9 | Empty states: the big stamps (ALL CAUGHT UP / ALL DONE / ALL BOUGHT), blank sticky notes, the dashed outline for a tab's first task, pencil | In review |
| 10 | Loading and error states: the bobbing logo, placeholder notes, "couldn't load" (with Try again) and "needs updating" cards | In review |
| 11 | Sign-in page: logo and tagline on the paper, the form on a taped sticky note | In review |
| 12 | Desktop layout: one-row top bar, a 1040px column, notes in a grid on Home and Chores, two columns for shopping lists, the Bought today receipt, dialog sizes | In review |
| 13 | The new tick for every hand-drawn box (the box gives, a fast strike, a jolt and an ink dot), and list items folding away onto the receipt | In review |
| 14 | Settings page: note color, animations on/off, week start, when Bought today clears, install, account; a cog instead of Sign out in the top bar | In review |
| 15 | Groceries dialogs: the list item form (number blank, days · weeks, "forget item…") and the Plan a shop form | In review |

Steps 2c and 8, and step options in the task form, were designed after this plan was made
(added to DESIGN.md on 2026-12-07), and so were steps 9 to 14. Until step 12, on wider
screens, layout beyond the top bar keeps its old look unless DESIGN.md says otherwise (it
does for the theme picker and the calendar's month). Pages DESIGN.md doesn't cover yet pick up the new colors
and fonts and keep their layout for now.

**Step 1: colors, fonts and paper**
- New color tokens from DESIGN.md: paper, text, lines, danger, and the urgency tape colors,
  which the urgency colors now use. The accent (buttons, links, the selected tab) is the
  theme's dark "ink"; yellow is the theme for now.
- Fonts: Caveat (handwritten) for page titles, Inter for everything else. Both are bundled with
  the app rather than loaded from Google, so they'll work offline once it's installable.
- The page is lined paper: faint blue rules every 32px and a red margin line, 16px left of the
  content (16px from the edge on phones, with content starting at 32px). The paper stays put
  while the page scrolls over it.
- Focus outlines are dark (the text color) instead of the accent.
- Screenshots lay the paper over the whole page, since a full-page shot would otherwise show it
  only down to the first screen.
- No new tests; everything still passes.

**Step 2: task notes, the check circle and the DONE stamp**
- Every task is a sticky note in the theme's color, with square corners, the bottom-right
  corner folded up, a soft shadow and a slight tilt that alternates down the list. This
  covers Chores, Home, planned shops on a list's tab, and the calendar's day view (its "coming
  up" and "missed" cards keep their own look until the calendar is designed).
- The urgency is written on a strip of tape at the top of the note (OVERDUE, DUE SOON, COMING
  UP, ON TRACK, NO DUE DATE, DONE TODAY), in place of the colored left edge and the badge. A
  task without a due date no longer repeats "No due date" in its details, since the tape says
  it. A done task's tape says "Done" if it was done on an earlier day.
- The name and steps are handwritten. Each step sits on its own ruled line, and ticked ones are
  crossed off. Edit is an underlined text button; "+ Add step" is plain text everywhere.
- Not done: a dashed circle with a faint check, in the theme's ink. It goes solid on hover.
- Done: a DONE rubber stamp in the theme's ink, with rough edges. It lands with a quick
  "thunk" only when you mark the task done, not when the page loads or another device does it
  (and not at all if your device is set to reduce motion). Tapping the stamp un-completes the
  task, as before. Done notes fade a little.
- Small text buttons on a note (Edit, Add step, the step counter, the date and the category)
  can be tapped anywhere within 44px of them.
- The keyboard tab-moving test pressed Enter a few milliseconds after Escape, sooner than a
  person could. It now waits like its other key presses.
- 1 new browser test.

**Step 3: tabs, top bar, bottom tab bar and sticker buttons**
- The top bar is paper colored, with the new logo: a sticky note in the theme's color with a
  check, beside "task**master**" ("master" in the theme's ink). The sign-in page uses it too,
  and the browser tab icon is the new app icon (a note on a dark square).
- The selected page in the top bar, and in the bottom tab bar on phones, has a small sticky
  note behind it. The bottom tab bar is paper with a dark line along its top.
- Category tabs are white index cards with handwritten names. The selected one is a sticky
  note, tilted and pressed onto the page; a tab being dragged lifts and tilts the other way.
  A dashed line runs under them. The add button is a dashed square with a +, named "Add a
  category" for screen readers (it was "+ Add").
- The category name is a big handwritten title. **Rename** and **Delete** are plain text.
- **+ Add task** (and **Add a category** when there are none) is a "sticker" button: sticky
  note colored, with a hard shadow, that presses onto the page when clicked. Other buttons
  (in dialogs, the shopping list, sign-in) change in later steps.
- Hovering over Home, Chores or Calendar puts a lighter sticky note behind it (no shadow).
  Hovering over a category tab that isn't selected fills it with the same lighter yellow.
- Browser tests updated for the add-category button's new name; no new tests.

**Step 2b: moving to Completed**
- Marking a task done stamps it straight away, before the save has finished. The note stays
  where it is, as it was, while the stamp lands and for a moment after (about half a second
  in all), even if the save is quicker.
- Then it glides down to **Completed**, fading to its done look, while the notes below it
  move up to close the gap. Nothing jumps. Undo (in the toast, or tapping the stamp) runs it
  backwards: the stamp goes and the note glides back to its place.
- Completing several tasks quickly: each gets its full moment before it moves.
- This works on Chores, Home and a list's planned shops. On the calendar's day view, the stamp
  lands but the note doesn't glide.
- With reduce motion on, there's no stamp animation and no glide: the stamp appears, and after
  the same short pause the note is shown in its new place.
- The note waiting in place can't be tapped again until it has moved.
- 1 more browser test (the first stamp test now covers the whole sequence), and 6 unit tests
  for which notes are held in place.

**Step 4: shopping list and the list tags on Home**
- The add field has no box: you write on a pen line, in handwriting, and **Add** is a
  sticker. The field still has a label for screen readers.
- **On the list** is one tall sticky note in the theme's color, with an item on each of its
  ruled lines and the bottom corner folded up. Names are handwritten, with notes small beside
  them; the pencil and ✕ are dark.
- **Probably time again** is a white index card with a dashed edge, tilted the other way, so
  suggestions don't look like things already on the list. **Add** is a small sticker and
  **Not yet** is plain text.
- **Bought today** is crossed off in grey pencil, laid out as before (DESIGN.md hasn't covered
  longer lists yet).
- Section titles are small capitals with a dark count badge ("ON THE LIST 2").
- On **Home**, each shopping list's summary is a white tag with a hard shadow, the list's name
  handwritten. The date beside "Coming up" and the summary line are smaller.
- The list screenshot now waits for every part of the page to load first, so it isn't cut
  short. No new tests.

**Step 2c: steps on task notes**
- Steps are written on the note's own ruled lines (one step per line, running across the
  note), each with a hand-drawn box. The real checkbox is still there for keyboards and
  screen readers, just invisible.
- Ticking a step draws an ink tick into its box (overshooting the corner), then a pen line
  through its name, which fades. This happens only as you tick it, not for steps already
  ticked when the page loads, and not at all with reduce motion on. Unticking removes both.
- A step for this time only has "(this time)" pencilled after it.
- The step counter is handwritten, with a hand-drawn arrow: "▸ 1/4 steps".
- "+ add step" is handwritten in ink on the line after the last step. A task with no steps
  has it on a line under its details (it used to sit in the details line).
- Adding a step: a dashed box and a dotted line to write on, with a small white **Add**
  sticker; under it, **This time · Every time** in handwriting with a hand-drawn loop round
  the current one (it draws itself when you pick); then **done** to close. Enter and Escape
  work as before.
- Browser tests updated for the new quick add (the choice is now a pair of radio buttons and
  the close button says "done"), and the step-ticking test checks the ink is drawn only when
  ticking.

**Step 5: toasts**
- A toast is a white card with a dark border and hard shadow, stuck at a slight tilt. It
  slides up and settles as it appears (it just appears with reduce motion on).
- Marking a task done shows a small DONE stamp, then **“Vacuum” done.** in bold and when
  it's next due. **Undo** is a small sticky-note sticker; the close button is a drawn ✕.
- When something couldn't be saved, the card is light red with red tape saying
  "COULDN'T SAVE".
- On phones it sits just above the bottom tab bar.
- A new screenshot, `toast-error`, shows a save that failed. No new tests.

**Step 6: dialogs**
- Every dialog is paper held on with beige masking tape, over a darker dimmed page, with
  square corners and a deep shadow. There are three kinds.
- **Small** (when you did a task): a sticky note in the theme's color, its corner folded,
  tilted a little. The title is handwritten; the date sits on a pen line with no box; **Save**
  is a white sticker and **Cancel** is underlined text.
- **Warning** (every delete or forget): a white index card with red "CAN'T BE UNDONE" tape and
  a red line under the title. The main button is a red sticker named for what it does:
  **Delete category**, **Delete list**, **Delete task**, **Delete shop** or **Forget item**.
  Deleting a task or shop, and forgetting a list item, used to ask inside the form; they now
  open this card over it. The masking tape sits right of centre on this card, out of the red
  tape's way.
- **Form** (the task form, New category, Rename and editing a list item): a lined notepad
  page, nearly the full width of a phone, with a red margin line. Everything sits on its
  lines, 30px apart: the title is a small label ("EDIT TASK"), the name is the headline, two
  lines tall, handwritten on a solid pen line (no "Name" label), and other fields are
  written on dotted lines. **Delete** (or **Forget**) is red text on the left of the button
  row, which stays at the bottom while the page scrolls; the lines scroll with the text.
- **The task form** has **Repeats / One-off** as tabs like the category tabs, then a row for
  each part of the schedule: **Repeats** ("Every week"), **Counted from** ("Last time
  done") and **Next due** (or First due, or Due date for a one-off, showing "None" when there
  isn't one). Tapping a row opens its picker under it, and only one is open at a time:
  - Repeats: "Every − 1 +" with **day / week / month** tabs, and **Daily · Weekly · Biweekly
    · Monthly** in handwriting, the current one circled. − and + go from 1 to 99 (a bigger
    number can still be typed, up to 365 as before).
  - Counted from: two options with drawn radio circles, each with its hint.
  - Next due: **Today · Tomorrow · In a week** (and **No due date** for a one-off), then a
    month calendar, weeks starting on Sunday. Past days are grey but can be picked. The
    chosen day is circled by hand. The hint that was under the date field is under the
    calendar.
- **Steps in the form** are one per line, handwritten, with "(this time)" pencilled after
  those for this time only. Each has an arrow that opens its options under it: **Every time ·
  This time**, then **remove step…**, which offers **skip this time** (it comes back next
  time) or **delete for good**. A step that's already for this time only just has **delete
  for good**. A skipped step is crossed out in pencil with **restore** on the right.
  Steps added in the form but not saved yet can now be skipped too (before, they were
  removed straight away).
- The old date fields and dropdowns in the task form are gone. The list item's "Usually
  need it again after" keeps its number and dropdown, on dotted lines.
- New unit tests for how a chosen day is described ("Today", "Tomorrow", "Sat, Dec 13").
  Browser tests updated for the new form: they open a row and pick a day on its calendar,
  check a row's value, and confirm deletes on the warning card. New screenshots of each
  picker (`edit-task-repeats`, `edit-task-counted-from`, `edit-task-next-due`) and of the
  warning card (`delete-task`).

**Fixes after re-reading DESIGN.md** (2026-12-08). DESIGN.md had gained sections since the
plan was made, and a few things built didn't match it:
- **Shopping list items** have the hand-drawn box instead of a plain checkbox. Ticking one
  draws the ink tick and pen line (as for steps), then the item moves to Bought today. The
  box, tick and pen line are now one shared piece, used by steps and list items.
- **Bought today** has a "Bought today:" label instead of the "BOUGHT TODAY 1" heading, with
  the items crossed off in grey and their boxes ticked.
- **An empty list** is the yellow note with its lines, "Nothing on the list." on the first
  and "(add what you need above)" on the second. (It said "Nothing on the list. Add what you
  need above." in grey text.)
- **A field that needs fixing** in a Form dialog: its line turns solid red, and the message is
  handwritten in red on the next line, after a "!" circle (under the value, on the right, for
  a schedule row). It's still read out when it appears.
- **Saving a form failed:** a light red card with "COULDN'T SAVE" tape just above the buttons,
  saying your changes are still there. (It was red text in the form.)
- **Wider screens:** only the phone layout is designed, so on wider screens dialogs are back
  to their old width (460px at most) and toasts to fitting their message. (I'd made them wider.)
- New screenshots: `new-task-error` and `edit-task-save-failed`.

**Step 7: theme picker**
- **Decision (2026-12-08): the theme is saved on each device**, not on the account, so each
  phone or computer keeps its own color and a new one starts yellow. (DESIGN.md asks for
  the decision to be recorded there; it's left for you, as you edit that file.)
- Six note colors: Neon yellow (the default), Mint green, Sky blue, Hot pink, Tangerine and
  Lavender. Picking one changes every note, sticker, tab and the logo straight away.
- **On a computer:** a **Theme** button with a tiny note in the current color, left of Sign
  out. It opens a white card, taped on, with "Note color" and the six colors as mini sticky
  notes; the current one has an ink tick. The card stays open to try another; Escape,
  clicking outside it or the Theme button closes it.
- **On a phone:** a row of six colored dots between the logo and Sign out, the current one
  ringed. On screens up to 400px wide the dots are a little smaller to fit.
- The chosen color is applied before the page is first drawn, so it doesn't flash yellow
  when the app opens. It's used on the sign-in page too, and stays after signing out.
- 2 new browser tests and 2 unit tests. New screenshots: `theme-picker` (desktop) and
  `chores-green`.

**Step 8: calendar** (2026-12-08). How it works is unchanged; this is how it looks.
- **The month and week are a wall calendar:** a white card taped to the page (one strip of
  tape on a phone, one at each top corner on a computer), with faint pencil lines between
  days. Dates are handwritten, and today's is circled in ink. Days outside the month are
  faded.
- **Five kinds of entry, each with its own look:** what's **due** is a small sticky note with
  a tab of tape in its urgency color; what's **done** is the same note faded, crossed off,
  with a mini DONE stamp; a **set date** (fixed schedule) is pencilled in; an **estimate**
  (counted from when it's done) is pencilled lighter with a "?" ("Vacuum?"); a **missed**
  date is pencilled and crossed out ("missed" after it in the week view).
- **On a phone, the month shows marks** instead of names: a scrap of tape for due, an ink
  tick for done, a pencil dot for a set date, a pencil circle for an estimate and a × for
  missed. After three, "+2" and so on.
- **On a computer, the month** shows up to three entries a day, then "+2 more", which opens
  the day. Long names are shortened with "…" (the "?" stays).
- **The week** on a phone is a row per day, the weekday and date on the left; an empty day
  says "nothing" in pencil. On a computer it's a column per day.
- **The day** is laid out on the page's ruled lines: the title on a line, and every task two
  lines tall (the name, then the details), with an empty line between them. Due and done
  tasks are sticky notes (with the check or DONE stamp, as on Chores, but without their
  steps or notes); "Done today ✎" is underlined with dots. Later and missed dates are pencil
  outlines with grey "SET DATE", cream "ESTIMATE" or grey "MISSED" tape. The lines match
  when the page is scrolled to the top (the paper stays put as the page scrolls).
- **Controls:** a hand-drawn **‹** and **›** around a handwritten **Today**, and **Month /
  Week / Day** as tabs like the category tabs. Titles are bigger and handwritten, and leave
  out the year when it's this year ("Dec 6 – 12", "Tuesday, December 8").
- **The key** under the calendar shows each kind as it looks (the marks, in the phone's
  month) instead of the old two-line legend.
- Wording: a later fixed date is now labelled "Set date" (it said "Due"), and an estimate
  "Estimate" (it said "Estimated").
- Unit tests for the titles without the year; browser tests updated for the new labels. New
  screenshot: `calendar-day`.

**Step 9: empty states** (2026-12-08). When each appears is unchanged; the look and some
wording are new.
- **Big stamps** in the theme's ink, a rectangular rubber stamp with a check and speckled
  ink, in a new self-hosted font (Bebas Neue):
  - Home, when things were done and nothing else is due this week: **ALL CAUGHT UP**, then
    "Nothing else is due in the next 7 days." (It said "All caught up: nothing else…".)
  - A chores tab with every task done: **ALL DONE**, then "Nothing left here for now."
  - A list with everything bought: **ALL BOUGHT**, followed by the "Bought today:" list. (It
    said "All bought.")
  - It lands with a thunk if you've just done the last thing, but not when the page opens.
- **Blank sticky notes** for getting started, taped on, with a white sticker:
  - Home with no chores yet: **No chores yet**, "Add some under Chores and they'll show up
    here as they come due." and **Go to Chores**.
  - Chores with no categories: **Start with a category**, "Group your chores, e.g. Cleaning,
    Laundry or Garden. A shopping list is a category too." and **+ Add a category**.
- **A new chores tab** shows a dashed pencil outline, **Add your first task** / "Something you
  do here, e.g. Water plants.", which opens the new task form. (It said "No tasks yet. Add one
  to start tracking it.")
- **Pencil** for quiet moments, with a wavy underline: Home with nothing due this week, **A
  quiet week ahead.** / "Nothing is due in the next 7 days."; a list whose planned shops are
  all done, **No more shops planned.** / "Plan one with "Plan a shop"."
- Browser tests updated (the first-task outline opens the form; the ALL DONE stamp). New
  screenshots: `empty-tab`, `empty-home-quiet`, `empty-all-done`, `empty-caught-up`,
  `empty-all-bought` and `empty-no-shops`, plus `empty-home` and `empty-chores` when the
  test account has no categories of its own (otherwise those two are skipped).

**Step 10: loading and error states** (2026-12-09). When each appears is unchanged.
- **The app starting** (while it checks whether you're signed in): the logo note bobs gently
  in the middle of the paper over a handwritten "Loading…", its dots appearing one by one.
- **A list loading** (Home, a chores tab, a shopping list, Chores itself and the calendar's
  Day view): three pale placeholder notes, shaped like task notes, pulse one after another
  instead of "Loading…". Screen readers hear what's loading, e.g. "Loading your tasks". The
  calendar's month and week still say "Loading…" (not designed).
- **A list that couldn't load:** a white card with red "COULDN'T LOAD" tape, e.g. "Your tasks
  didn't load. Check your connection. They'll appear here as soon as it's back.", the
  technical message in small type, and a **Try again** sticker, which is new: it loads that
  list again. It's also loaded again by itself when the device comes back online. (It was a
  line of red text.) With no connection at all, the card appears after about 7 seconds, as
  Supabase tries three times first.
- **The database needs updating** (a migration hasn't been run): the same card with orange
  "NEEDS UPDATING" tape, saying to run the newest file in `supabase/migrations` in the
  Supabase SQL Editor and reload, with no Try again. A missing table now counts as well as a
  missing column or function.
- 3 new browser tests (Try again, the database needing an update, the placeholders while
  loading). New screenshots: `loading-tasks`, `load-failed` and `needs-updating`.

**Step 11: sign-in page** (2026-12-09)
- On the lined paper: the logo note, tilted, next to a bigger "task**master**", and "Your
  chores, on every device." handwritten on a line of the paper.
- The form is on a large yellow sticky note, taped on: **Sign in** handwritten, Email and
  Password written on pen lines (no boxes), and a white **Sign in** sticker on the right,
  which says "Signing in…" while it works.
- **A wrong email or password** turns both lines red and says "Wrong email or password. Try
  again." in red handwriting above the button (it showed the sign-in service's "Invalid
  login credentials"). Other errors show their own message the same way.
- It uses the color saved on the device, if one was picked; otherwise yellow.
- **The setup page** ("Almost there", only when the app isn't configured) is the same page,
  with the instructions on the note.
- 1 new browser test (a wrong password). New screenshot: `sign-in-error`.

**Step 12: desktop layout** (2026-12-09)
- **Top bar** (from 721px wide): one row, a smaller logo and name, and the page links as
  smaller tabs. The page sits in a 1040px column, with the paper's red margin line moving
  with it so it stays just left of the content.
- **Home and Chores:** task notes sit in a grid (as many 280px-plus columns as fit), each
  tilted a little differently. On Home, the summary line and the list-overview note share
  one row. Titles are 46px.
- **"+ Add task" moved into the heading row** on Chores, next to the category name (on
  phones it drops onto its own line under the heading). Rename and Delete sit on the right.
- **Shopping lists:** two columns on a computer. On the left are the add field and On the
  list, larger. On the right: planned shops, "plan a shop", Probably time again, and Bought
  today. Phones keep one column in the same order as before.
- **"plan a shop"** is now handwritten in ink, after a small calendar.
- **Probably time again:** "Add" is a small note-coloured sticker; "not yet" is handwritten.
  Long item notes are cut short with "…".
- **Bought today is a till receipt:** a white slip with a torn bottom edge, slightly tilted,
  headed "BOUGHT TODAY" and the date over a dashed line. Bought items are crossed off in
  pencil, with a grey box and an inked tick. Untick to put an item back; the pencil edits it.
- **Dialog sizes on a computer:** forms are 480px wide, 56px from the top of the window,
  only as tall as their content. If the window is too short they stop 56px from the bottom
  and scroll inside. Small notes are 400px wide and warning cards 420px wide, both centred.
- Not in this step: the new list item and Plan a shop dialog layouts, the new tick, items
  folding onto the receipt, and the Settings cog. These come in steps 13 and 14 and the
  Groceries pass.

**Step 13: the new tick, and items folding onto the receipt** (2026-12-09)
- **Ticking any hand-drawn box** (a task's steps, shopping list items) now plays the full
  tick from DESIGN.md. The box gives under the finger as the tick is drawn, and the name
  fades. The pen strikes across the name, starting slowly and whipping to a hard stop just
  past the end. The word jolts as the pen lands, and an ink dot is left where it lifted.
  It's all over in about half a second.
- Anything already ticked (on load, or on the receipt) shows the finished line with its ink
  dot, without the animation. Unticking removes the tick, line and dot at once.
- **A ticked list item** stays a moment, then its row folds shut and the rows below slide
  up. The item then drops onto the Bought today receipt as if printed. **Unticking it on the
  receipt** puts it straight back on the list, and its row unfolds.
- With reduce motion on, the tick, line and dot just appear, and a ticked item moves to the
  receipt at once. (Until the Settings page in step 14, this follows the device's setting.)
- Saving still happens on the tap; the animation doesn't hold it up.
- 2 new browser tests (the fold, drop and unfold; moving at once with reduce motion); the
  step tick test now checks each part of the animation.

**Step 14: Settings page** (2026-12-09)
- **A Settings page** (`/settings`). On phones a hand-drawn cog replaces Sign out in the top
  bar. On a computer it's the cog and "Settings", with the sticky-note highlight while
  you're on the page. Sign out has moved to the page.
- **Laid out on the paper's lines,** which on this page scroll with it, starting right under
  the top bar. The top bar now has a fixed height everywhere: 52px on phones, 58px on a
  computer. On a computer, labels sit in a column on the left.
- **Note color:** the six colors as mini sticky notes; the same setting as the dots and the
  Theme card.
- **Animations: on · off.** Until it's chosen, it follows the device's reduce-motion
  setting. When off: the stamp, ticks, glides, toasts, loops and the receipt all just
  appear, and the loading screen holds still. Every "reduce motion" rule now reads this
  setting instead of the device's (`data-motion` on the page, set before the first paint
  like the theme).
- **Week starts on: Sunday · Monday,** for the calendar's month and week views. Until it's
  chosen, it's Sunday where the device's region starts the week on Sunday, Monday otherwise.
- **Bought today clears: at midnight · after 12 hours · after 24 hours.** It only changes how
  long ticked items stay on the receipt (worked out from when each was ticked off, which was
  already saved, so no migration). An item still on the receipt isn't suggested again. The
  receipt checks the time every minute, so items leave without a reload.
- **Account:** the email and a white **Sign out** sticker.
- All of these are kept on each device, like the theme, and apply straight away.
- Left off until they're built: Install (Stage 6), and change password and delete account
  (Stage 7).
- 4 new browser tests and 4 new unit tests. New screenshot: `settings`.

**Step 15: Groceries dialogs** (2026-12-09)
- **Editing a list item** now matches the other notepad forms. It's titled **EDIT ITEM**,
  with the name in large handwriting ("e.g. Milk") and the note on its dotted line.
- **Usually need it again after:** a small number blank, then **days · weeks** as sticky
  tabs (singular for 1). Under it: "Leave it blank and Taskmaster learns it from your shops.",
  plus "So far: about every 9 days." once there's a learned gap.
- **Forgetting an item** is now behind **forget item…** at the bottom of the form (like
  "remove step…"). It shows **forget for good**, with "no more suggestions, and its history
  goes too" pencilled under it. This replaces the separate Forget warning card, and the Forget
  button has gone from the button row (Cancel and Save are left).
- **Plan a shop:**
  - There's no "Counted from" row any more, since a shop is always on set days.
  - A repeating shop shows **Repeats** ("Every Wednesday", from the day picked) and **Next
    shop**; a one-time shop shows **Date**.
  - The hint now sits under the rows instead of inside the calendar: "The day you plan to
    go…" for once, "Shows on Home and the calendar, with what's on the list." for repeating.
  - The name placeholder is "e.g. Big shop".
- Short hints like these can sit as two small lines inside one line of the page.
- Browser tests updated for the new item form and shop rows. New screenshots:
  `list-item-forget` and `plan-shop-repeats`.

**Fixes from design review 2** (2026-12-09, see [DESIGN-REVIEW.md](DESIGN-REVIEW.md))
- **Category tabs on phones:** no scrollbar under the strip (it read as a heavy grey bar).
  It still scrolls by swiping, and has a little room at the end so it only scrolls when the
  tabs don't fit.
- **Form dialogs on phones** (task, item, shop, category) are nearly full screen now: 14px
  from each edge, with the buttons at the bottom. They no longer jump as they grow (the
  browser's own size limit for dialogs was making them narrower too). On a computer they're
  still sized to their content.
- **"When did you do …?"** writes the date out ("Wed, Dec 9, 2026") on the pen line with a
  calendar icon. Tapping the line opens the browser's date picker, and it can still be typed
  into.
- **The paper's rules start under the top bar** on every page, so none sits right against
  its border (it looked like a double line on a computer). The calendar's day view still
  snaps to them.
- **Settings, Account:** the email has an "Email" label.
- **"forget for good"** (and the other handwritten buttons on the forms) is underlined only
  on hover with a mouse, not left underlined after a tap. The pencilled line under it wraps
  onto the page's lines when it's long.

### Stage 6: installable app
No migration needed.
- **Add to home screen:** the app has a manifest, so it can be installed and opens full
  screen from its own icon, without the browser's address bar. The icon is the logo's sticky
  note on a white square (it was a dark square until the touches after Stage 7) (`design/logo/taskmaster-icon.svg`), in the sizes phones and
  browsers ask for, including one Android can cut to its own shape and one for iPhones.
  `node scripts/make-icons.mjs` makes them again into `public/icons/` if the logo changes.
- **Faster loading:** a service worker (from vite-plugin-pwa) saves the app's code, the
  fonts' Latin letters and the icons on the device, so after the first visit the app opens
  without downloading them again. Fonts for other alphabets load only if a name uses them,
  and are kept after that. Chores still come live from Supabase; the service worker leaves
  those requests alone.
- **Opening without a connection:** the app opens, and says at once that the chores didn't
  load ("Your tasks didn't load."). It loads them by itself when the connection is back.
  Before, Supabase retried for 7 seconds first, showing the loading notes meanwhile; now
  requests fail straight away while the device is offline.
- **Updates:** a new version is saved in the background and used the next time the app is
  opened. No message asks you to reload.
- **Install Taskmaster in Settings:** a white sticker in a new "The app" section, with the
  hint "Adds Taskmaster to your home screen." It shows only where the browser offers
  installing (Chrome and Edge, on Android and desktop) and goes once it's used or the app is
  installed. Safari never offers it, so on an iPhone use Share → **Add to Home Screen**.
- Only builds have the service worker (`npm run build`, then `npm run preview`); `npm run dev`
  doesn't. The browser tests build the app and serve it on port 4180 for the new tests.
- 3 new browser tests.

### Stage 6b, part 1: reading offline
No migration needed. The offline sign is option A from the mockup ("Offline sign" boards on
the design canvas).
- **A copy on the device:** the app keeps your categories, tasks, completions and list items
  in the browser's storage (IndexedDB), one copy per person, and every page reads from it.
  So pages open straight away, and everything can be looked at without a connection: Home,
  Chores, the calendar and shopping lists.
- **Keeping it up to date:** a table is loaded again from Supabase whenever it changes, on
  this device or another (as before, through Realtime), when the app comes back into view,
  and when the device is back online. A change made here is done once its tables have been
  loaded again, so it shows as soon as it's done. Tables are loaded in pages of 1000 rows,
  since Supabase sends at most 1000 at a time.
- **Opening the app:** it shows the copy saved last time straight away, then loads afresh,
  so something changed on another device can show the old way for a moment first.
- **The OFFLINE tape:** while the device has no connection, a strip of grey tape saying
  "OFFLINE" (with a crossed-out cloud) is stuck across the bottom edge of the top bar, on
  every page. It comes off when the connection is back.
- **Staying signed in offline:** a sign-in has to be renewed with Supabase every hour, which
  needs a connection. Opened offline after that, the app now carries on as the last person
  signed in on this device, and the sign-in is renewed when the connection is back. (Before,
  it would have shown the sign-in page.)
- **Signing out** deletes the copy from the device.
- **Not yet:** changes still need a connection. Offline, they fail with the usual "Couldn't
  save" message. That's part 2.
- 10 new unit tests and 2 new browser tests; the installable app's offline test now checks
  that your chores show offline, also after the sign-in has run out.

### Stage 6b, part 2: changing things offline
**Migration:** run [0008_offline_ids.sql](supabase/migrations/0008_offline_ids.sql). Until it's
run, the app works online as before, but changes made offline wait (the tape says "N to
sync") and the database-needs-updating message shows.
- **Everything can be changed offline:** ticking tasks off (and Undo), editing, adding and
  deleting tasks and tabs, reordering tabs, changing the day something was done, and the
  shopping lists. A change shows straight away, on every page, the way it will once saved.
- **Saved when back online:** changes made offline are kept on the device, also if the app
  is closed, and sent in the order they were made as soon as there's a connection, whichever
  page is open (Settings too). The tape
  on the top bar says "OFFLINE · 2 TO SYNC" while they wait and "SYNCING" (with a turning
  arrow) while they're sent, then comes off.
- **Online, nothing changes:** with a connection and nothing waiting, changes go straight to
  the database as before, and its messages show as before. If the connection drops in the
  middle of a change, it's kept and sent later instead of failing.
- **The database having trouble counts as offline:** if it doesn't give a real answer (Supabase
  is down or the project is paused, a request times out, the database is busy, the sign-in
  needs renewing), the change is kept the same way, with the tape saying "N TO SYNC". While
  online, it's tried again after 5 seconds, then 15, 30, 60, 120, and every 5 minutes after
  that. Only a refusal of the change itself is reported.
- **Messages:** "Couldn't … Check your connection and try again." now only shows where that's
  what's wrong (loading). A change the database refuses for another reason says "Couldn't
  save the task. Try again." A task added to a category deleted elsewhere says "That category
  no longer exists." (checked on the device too). Editing or deleting something already
  deleted elsewhere isn't refused at all: the database just has nothing to change.
- **Checked on the device first:** a change the database would refuse (a tab name already
  used, an item already on the list) is refused offline too, with the same message.
- **When a change can't be saved:** if something changed elsewhere meanwhile (say, a task
  ticked off offline was deleted on another device), that change is dropped when it's sent,
  and a "Couldn't save" message says "A change made offline wasn't saved." with the reason.
  The rest are still sent.
- **New things get their id on the device**, so they can be changed (or undone) offline
  before they're saved. Migration 0008 lets the database take those ids.
- **Signing out** with changes not saved yet asks first ("Sign out without saving?"), since
  signing out deletes them from the device.
- **Close to, not exactly, the database:** offline, a list item put back with Undo doesn't
  get its previous "last bought" date back until it's sent; how often an item is usually
  bought is worked out again once purchases are sent.
- 35 new unit tests (each kind of change, sending them, trying again, and which database
  errors are temporary, in `SupabaseRepository.test.ts`) and 6 new browser tests.
- The screenshots of a failed save (`edit-task-save-failed`, `toast-error`) now fake the
  database refusing the save (a broken rule; "That task no longer exists."), since a dropped
  connection or a server error now keeps the change to send later.

### Top bar hovers (after Stage 6)
- Hovering over Settings in the top bar turns the cog by one tooth (and back when the pointer
  leaves) instead of showing a light note behind it. The note behind it while you're on
  Settings (desktop) is unchanged.
- Hovering over Theme (desktop) lifts the bottom of its little sticky note up off the page
  toward you, as if it's being picked up, then lets it drop back.
- Both only with a mouse, and not with animations off.

### Stage 7a: creating an account and resetting a password
Approved on the "Stage 7a — Accounts" boards. **No migration**, but Supabase needs setting up
(README step 4): sign-ups on, Confirm email on, minimum password length 8, the Site URL and
Redirect URLs, and your own email service (SMTP) for anyone outside your Supabase team.
- **Create an account:** "New here? **Create an account**" under the sign-in note switches the
  note to Create account (email, password, "At least 8 characters."). Then "Check your
  email": the link in it opens the app signed in (`/welcome`). Until then, signing in says
  "Confirm your email first…" with **Send it again**.
- **An email that already has an account** says so on the email line, with **Sign in
  instead**. (Supabase doesn't say it outright, so as not to give away who has an account;
  the app reads it from the answer, and the person asked to show it.)
- **Forgot password?** on the sign-in note asks for the email and sends a link. The "Check
  your email" note doesn't say whether there's an account. The link opens **Choose a new
  password** (`/new-password`); saving it opens the app.
- **A link that has run out** (or was used already) opens "That link has run out", with an
  email field and **Send new link**, which sends the same kind of email again.
- **Check your email** has "Nothing yet? Check spam, or **send it again**".
- The email typed on one note carries over to the next. Moving to another note puts focus on
  its heading. "Back to sign in" (or "Have an account? Sign in") sits under the note.
- The sign-in service's messages are put in plain words (wrong password, too many tries,
  can't reach Taskmaster, and so on); see `src/auth/authErrors.ts`.
- The sign-in page now uses Supabase's error code for a wrong password (the message still
  works for older servers).
- Also: `useSyncStatus` reads the sync status with `useSyncExternalStore` (it set state in
  an effect, which the linter warned about).
- 7 new unit tests (`src/auth/auth.test.ts`) and 6 new browser tests (`e2e/accounts.spec.ts`;
  Supabase's email endpoints are faked, so no accounts are made and no emails are sent).
  New screenshots: `sign-in-unconfirmed`, `create-account`, `create-account-taken`,
  `check-email`, `forgot-password`, `check-email-reset`, `link-expired`, `new-password`.

### Stage 7b: Continue with Google
Approved as option A on the "Stage 7b — Continue with Google" boards. **No migration**; needs
a Google OAuth client and Supabase's Google provider turned on (README step 4).
- **Continue with Google** at the top of the sign-in and create-account notes: a white
  sticker (as the others, with the hard shadow and a slight tilt) with Google's "G" and the
  words in Inter, not handwriting, as Google's sign-in guidelines ask. Under it, a pencil
  line with a handwritten "or", then the email form.
- It goes to Google's page, which comes back to `/signed-in`. A new Google user gets a new
  account (with Groceries, Laundry and Cleaning); one whose address already has an email
  account is joined to it by Supabase, so the chores are the same.
- **Cancelled or failed** on Google's page: back on the sign-in note, with "Couldn't sign in
  with Google. Try again, or use your email below." under the sticker.
- **Offline:** pressing it says "You're offline. Connect to the internet to sign in with
  Google." instead of opening a page that can't load.
- 1 new unit test and 3 new browser tests (the step to Google is stopped before Google, so
  no real Google sign-in is needed). New screenshot: `sign-in-google-failed`; `sign-in` and
  `create-account` now show the sticker.

### Privacy policy (for Google's sign-in setup)
- A **Privacy** page at `/privacy`, open to anyone, signed in or not (and offline, from the
  installed app). It's on the sign-in page's lined paper, in plain words: what Taskmaster
  keeps (account, what Google passes on, what you put in), what for (only running the app:
  no ads, selling, tracking or emails you didn't ask for), who handles it (Supabase,
  Cloudflare, Google), who can see it, the copy on the device, deleting your data, changes.
  It names "Taskmaster" and gives no contact email.
- A small **Privacy** link at the bottom of the sign-in page.
- Its link goes in Google Auth Platform → Branding → **Privacy policy link**, to publish the
  Google app (no logo needed).
- It says Delete account is in Settings, which Stage 7c added.
- 1 new browser test. New screenshot: `privacy`.

### Stage 7c: change password and delete account
Approved on the "Stage 7c — Settings" boards. **Migration:** run
[0009_delete_account.sql](supabase/migrations/0009_delete_account.sql) (until then, Delete
account says the database needs updating).
- **Settings → Account** now has **Password: change password** (handwritten, in the theme's
  ink), and **delete account…** (handwritten, red) beside the Sign out sticker.
- **Change password** (a Small dialog, the sticky note): Current password and New password
  ("At least 8 characters."). The current one is checked first, so a phone left unlocked
  isn't enough: a wrong one says "That's not your current password." on its line. Saving
  closes it with the message "Password changed."
- **Set a password:** an account made with Google has no password. Its Settings say **set a
  password**, with the hint "You sign in with Google. A password lets you use your email
  too."; the dialog asks only for the new one ("Password set."). The app notes on the account
  that it has one (Supabase doesn't record that by itself).
- **Delete account** (a Warning dialog, the "CAN'T BE UNDONE" card): "Delete your account?
  Everything in it goes too: every tab, chore and shopping list, and their history, on every
  device. You'll be signed out." The red **Delete account** sticker stays faded, and does
  nothing, until **DELETE** is typed (any letter case). Then the account and everything in
  it is deleted from the database, the copy on the device is cleared, and the sign-in page
  shows.
- Both need a connection, and say so offline ("You're offline. Connect to the internet
  to…").
- 8 new unit tests (`src/auth/account.test.ts`) and 2 new browser tests (saving the password
  and deleting are faked, so the test account stays as it is). New screenshots:
  `change-password`, `delete-account`; `settings` shows the new lines.

### Settings and icon touches (after Stage 7)
No migration needed.
- **Privacy policy link** at the bottom of Settings (small and grey, as on the sign-in
  page). New browser test.
- **The Settings button isn't highlighted** on its own page any more: no sticky note behind
  it (on desktop its label still turns bold). The nav links keep theirs.
- **Install Taskmaster** sits on the same line as the "The app" heading, beside it.
- **App icon:** the sticky note now fills the square, on white instead of the dark square
  (the browser tab's `favicon.svg` and the home-screen icons from `scripts/make-icons.mjs`).
  The Android icon keeps the note inside the middle 80%, as Android needs, so it has more
  white around it. A phone that already installed the app may keep the old icon until it's
  installed again.

## Upcoming stages

| Stage | What                                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------------------- |
| 4     | **Chore types,** in three parts reviewed one at a time (details below): **4a** one-off tasks and fixed schedules (done), **4b** shopping lists (built), **4c** planned shops (built) |
| 5     | **Calendar** (built): month, week and day views of what's due, done, coming up (estimated where it depends on when it's done) and missed |
| 6     | **Installable app (PWA)** (built): add to your phone's home screen, home-screen icon (from the new logo), faster loading |
| 6b    | **Working offline:** a copy of your data on the device. **Part 1** reading offline, with the OFFLINE tape (built); **part 2** making changes offline, saved when the connection is back (built) |
| 7     | **Accounts**, in three parts: **7a** creating an account (with email confirmation) and forgot password (built); **7b** Continue with Google (built); **7c** change password and delete account (typing DELETE to confirm) in Settings (built) |
| 8     | **Households (later):** shared household chores alongside personal ones |

Decided for the calendar (Stage 5): a completion appears on the day it was done, and its date
can be changed from there too. Repeats counted from when a task was last done are shown as
estimates; an overdue task shows on its due date and today; missed fixed dates are shown;
late completions aren't marked specially.

### Stage 4 design: chore types
Three types of chore, decided 2026-12-07:

- **Routine:** what tasks are today. Repeats, and is done as a whole, with steps that can
  differ each time (e.g. clean the house every 2 weeks, mopping as well this time). New: a
  routine can count from when it was last done (as now), or follow **fixed dates** set
  from outside (e.g. bins out every Tuesday), which doing it late or early doesn't move.
- **One-off:** doesn't repeat (e.g. fix the leaky tap). Due date and steps are optional.
  Once done it leaves the list, but stays in the history and on the calendar.
- **List:** a running shopping list (e.g. groceries) that's never "incomplete" as a whole.
  Items are added when needed and ticked off when bought. Bought items are remembered for
  quick re-adding. Items bought regularly are *suggested* ("Probably time again: Milk")
  rather than added automatically. Lists and their items stay off the calendar, but you can
  plan a shop (e.g. a big grocery shop on Saturday) and that does show on it.

A tab is either a chores tab (routines and one-offs) or a list tab.

## Test steps

**Automated:** `npm run check` (unit tests and build) and `npm run test:e2e` (browser tests)
cover most of the steps below. The manual steps are for checking how things look and feel,
and for what automation can't easily do, such as using two real devices or waiting for a
new day.

Run `npm run dev`, open the address it prints and sign in. Check things on a phone-sized
window as well as a full-width one.

### Categories (Stage 1)
1. Go to **Chores**. You should see Groceries, Laundry and Cleaning as tabs.
2. Click **+ Add** and create "Yard". It appears as the last tab and is selected.
3. Try adding "yard" again. You should get an error saying the name is taken.
4. Rename "Yard" to "Garden". The tab updates.
5. Delete "Garden". The confirmation says how many tasks it has, and afterwards the first tab
   is selected.

### Tasks and urgency (Stage 2)
1. In Cleaning, add "Vacuum", every 1 week, with the due date left blank. It shows orange,
   **Due soon** and "Due today".
2. Add "Mop", every 2 weeks, due 10 days from now. It shows green, **On track** and "Due in 10 days".
3. Add "Dust", every 1 week, due 3 days ago. It shows red, **Overdue** and "3 days overdue".
4. Add "Wash windows", every 1 month, due in 10 days. It shows yellow, **Coming up**.
5. Edit "Mop" and change the interval to 1 week. The due date field updates as you type.
   Save, and the card shows the new date.
6. Add a task with the steps "Kitchen", "Hall" and "Stairs". The steps start hidden behind
   a "0/3 steps" button. Click it to show them. Each step's checkbox saves immediately, and
   the counter updates.
7. Reload the page. The steps are still shown, because the card remembers being expanded.
   Click the counter again to hide them. A task with a single step always shows it.
8. Delete a task from its Edit dialog. It asks you to confirm first.

### Completing tasks (Stage 2)
1. Click the round check on "Dust". It moves under **Completed**, crossed off, showing
   "Done today · Next due …" a week from today. A toast confirms the date.
2. Click the green check on "Dust". It returns to the main list, red and overdue again.
3. Complete "Dust" again and press **Undo** in the toast. The result is the same as step 2.
4. On the task with steps, show the steps and tick all three. Ticking the last one completes the task.
   Un-complete it, and its steps come back with the last one unticked.
5. If every task in a category is completed, the list says "All done here for now."

### Changing when a task was done
1. Complete a weekly task that's due today. Under **Completed** it says "Done today ✎ · Next
   due …" a week from today.
2. Click "Done today". Pick the day before yesterday. The hint under the field changes to a
   next due date 5 days from today.
3. Save. The card now says "Done" with that date, and the next due date has moved. It stays
   under **Completed** for the rest of the day.
4. Open it again and pick tomorrow. Saving shows "The date can't be in the future."
5. Un-complete the task. It's back in the list as "Due today".

### Steps that change each time
1. In Groceries, add "Weekly shop", every 1 week, due today, with the steps "Eggs" and
   "Bread". Both show "Every time" in the dialog.
2. On the card, click "0/2 steps" to show the steps, then **Add step** under "Bread". The
   menu beside the field says "This time only". Type "Milk", press Enter, type "Batteries",
   press Enter. Both get a "this time" tag. Click **Done**.
3. Reload. All four steps are still there.
4. Open **Edit**. Set "Milk" to "Every time". Click × on "Bread" and choose **Just this
   time**: it shows as skipped. Click **Restore**, then remove it just this time again. Save.
   The card shows Eggs, Milk and Batteries, with only Batteries tagged.
5. Complete the task, then un-complete it. The list is back as it was in step 4.
6. Complete it again and leave it. Tomorrow (or after changing your device's date), the
   next time starts with Eggs, Bread and Milk, all unticked. Batteries is gone.
7. On a task without steps, click **Add step** next to its due date. Switch the menu to
   "Every time", add a step, then reload and click **Add step** again: the menu still says
   "Every time". On another task it says "This time only".

### One-off tasks and fixed schedules (Stage 4a)
1. In Cleaning, click **+ Add task**, choose **One-off**, name it "Fix leaky tap" and leave
   the due date blank. The repeat fields disappear. Save: the card has a grey edge, "No due
   date" and "One-off".
2. Go to **Home**. It isn't listed, and the summary says "1 with no due date".
3. Back in Cleaning, complete it. The toast says "“Fix leaky tap” done." with no next date,
   and it's under **Completed** without "Next due". Un-complete it, then complete it again.
   Tomorrow it's gone from the list.
4. Add a one-off "Renew passport" due tomorrow. It's green with "Due tomorrow", and shows
   on Home.
5. Add "Bins out", every 1 week, **Count from: Fixed dates**, first due 2 days ago. The hint
   under the date says "From this date it repeats every …" with that weekday; the card says
   "Every …" with it.
6. Complete it. "Next due" is 5 days from today, on the same weekday, not a week from today.
   Click "Done today", pick yesterday: the hint still gives the same next due date.
7. Edit it and change the interval to 2: the due date doesn't move. Save: "Every 2 weeks on …".

### Shopping lists (Stage 4b)
1. On Chores, click **+ Add**, name it "Hardware" and choose **Shopping list**. The new tab
   shows "Add an item, e.g. Milk" and "Nothing on the list", with no **+ Add task** button.
2. Add Milk, Eggs and Bread. They're listed newest first. Add "milk" again: it says "“Milk”
   is already on the list."
3. Tick Milk: it moves to **Bought today**, crossed off. Click ✕ on Eggs: it's gone, and not
   under Bought today. Untick Milk: it's back on the list.
4. Start typing "Eg": Eggs is offered. Add it: it's back on the list once, not twice.
5. Click the pencil on Milk. Add the note "2L" and set "Usually need it again after" to 1
   week. Save: "2L" shows next to Milk. Tick it off.
6. Tomorrow nothing is suggested. A week later (or after changing your device's date) Milk
   is under **Probably time again**, "bought 7 days ago · usually every week", and Home says
   "Hardware: 1 probably needed again". **Not yet** hides it for a few days; **Add** puts it on
   the list.
7. In Milk's edit dialog, click **Forget**, then **Forget item**. It's gone and no longer
   offered as you type.
8. Delete the Hardware tab: the warning mentions its items and purchase history.
9. Converting Groceries: run PART 1 of the script and check the preview, then PART 2. The
   Groceries tab is now a list, with unticked steps on it and the rest offered as you type.

### Reordering tabs
1. On Chores, drag the Cleaning tab to the left of Groceries. The other tabs slide aside, and
   it stays where you dropped it. The page doesn't switch to Cleaning.
2. Reload: the order is kept. On Home, shopping lists are in the same order.
3. With another device open, the order changes there too.
4. Start dragging a tab, then press Escape before letting go: it goes back, and letting go
   doesn't open it.
5. Keyboard: press Tab until a category tab is focused, press Space, then the left arrow, then
   Space. It moves one place left. Enter still opens a focused tab.
6. On a phone: swipe across the tabs: they scroll. Press and hold a tab until it lifts, then
   drag it: it moves, and no link menu appears.

### Planned shops (Stage 4c)
1. Open a shopping list tab and click **Plan a shop**. The name says "<list> shop" and
   **Once** is picked. Click **Plan shop** without a date: it asks you to pick a day.
2. Pick tomorrow and save. A card above the list says "Due tomorrow · Once · Nothing on the
   list yet" (or how many items are on it). Add an item: the count goes up. Tick it off: it
   goes down.
3. Go to **Home**: the shop is listed with the list's name, and its link opens the list.
4. Complete it on Home: it's crossed off under Completed, and the items on the list are
   unchanged. Un-complete it.
5. Plan another shop with **Repeats**, every 1 week, on a date 3 days away. The form shows
   "Count from: Fixed dates" and the hint names the weekday; the card says "Every <weekday>".
   Complete it: the next date is a week after the first one.
6. Edit a shop: the dialog is "Edit shop" with no steps. Delete it: the warning says the list
   stays as it is.

### Calendar (Stage 5)
1. Open **Calendar**. It shows this month with today circled. On a phone, days show marks
   instead of names.
2. Click a task's name in a day: its edit window opens, and closing it leaves you on the month.
   Click elsewhere in a day (or tap a day on a phone): the **Day** view opens for it, and the
   back button returns to the month.
3. A weekly task counted from when it's done (e.g. Vacuum) shows as a sticky note on its due
   date, then pencilled in lighter with a "?" on the following weeks. Open one of those days:
   the card says "Estimate" and "If it's done on time".
4. A fixed-date task (e.g. Bins out every Tuesday) is pencilled in every Tuesday, without a "?".
5. An overdue task has red tape on the day it was due and on today.
6. Open today and complete a task: it's crossed off there. Back on the month, its next due
   date has moved.
7. Go back a week or two with **‹**. Completed tasks are crossed off on the days they were done.
   For a fixed-date task you skipped, that date says **Missed**.
8. In the Day view, on a completion, click "Done … ✎" and change the date: it moves to that day.
9. Switch to **Week**: a column per day (a row per day on a phone). Click a task: its edit
   window opens. Click a day: the **Day** view opens for it. There, **›** and **‹** move a day
   at a time, and **Today** comes back.
10. Reload: the same view and date are shown. The browser's back button goes back through them.
11. A shopping list's items never appear; a planned shop does, on its date.

### Clicking outside a dialog
1. Edit a task and change its name, then click the dimmed page outside the window. It closes
   and the name is unchanged, as with **Cancel**.
2. Edit it again, select the name's text by dragging, and let go outside the window. It stays
   open.

### New design, step 1: colors, fonts and paper
1. Every page has an off-white background with faint blue lines and a red margin line on the
   left. Scroll a long page: the lines stay put while the tasks move over them.
2. On a wide window, the red line sits just left of the content and moves with it when the
   window is resized. On a phone it's near the left edge, with content starting just right of it.
3. Page titles (such as "Coming up" and the calendar's month) are handwritten. Everything else
   is in a clean font.
4. Buttons, links and the selected tab are dark brown instead of indigo. Urgency colors are a
   little brighter (red, orange, yellow, green).
5. Press **Tab** to move around: the focus outline is dark.
6. Turn off your internet, then reload: the fonts still look the same (they come with the app).

### New design, step 2: task notes and the DONE stamp
1. Go to a tab with several tasks. Each is a yellow sticky note with a folded bottom-right
   corner, tilted slightly, alternating left and right. Through the fold you can see the paper.
2. Each note has tape at the top saying how urgent it is: OVERDUE (red), DUE SOON (orange),
   COMING UP (yellow), ON TRACK (green), or NO DUE DATE (grey) for a one-off without a date.
3. Hover over the dashed circle: it goes solid. Click it. A DONE stamp lands with a little
   bounce and the note moves under **Completed**, faded, crossed off, with DONE TODAY tape.
4. Reload: the stamp is there without the bounce.
5. Click the stamp: the task goes back on the list.
6. Expand a task's steps: each is handwritten on its own line. Tick one: it's crossed off.
7. On **Home**, the same notes show their category as a small chip, which opens its tab.
8. On a phone, tap just above or below **Edit** or "+ Add step": it still works.

### New design, step 2b: moving to Completed
1. On a tab with three or more tasks, mark the second one done. The stamp lands on it at once,
   and the note stays put for about half a second.
2. Then it glides down under **Completed**, and the notes below it slide up. Nothing jumps.
3. Click **Undo** in the message at the bottom. The stamp disappears and the note glides back.
4. Mark two tasks done one right after the other: each stays put for its own moment, then
   moves.
5. Turn on your device's reduce-motion setting (Windows: Settings › Accessibility › Visual
   effects › Animation effects off) and mark a task done: the stamp just appears, and the
   note moves after a short pause, with no sliding.

### New design, step 2c: steps on task notes
1. Open a task with steps. Each step is handwritten on a line of the note, with a hand-drawn
   box. Tick one: a tick is drawn into the box and a line through its name.
2. Reload: the ticked step is shown ticked, without drawing it again.
3. Click "+ add step" under the last step. Write a step on the dotted line and press Enter
   (or click **Add**): it joins the list, and the line is ready for the next one.
4. "This time" is circled. Click "Every time": the circle draws itself round it. Steps added
   now are for every time; others show "(this time)" after their names.
5. Click **done** (or press Escape) to close it.
6. On a task with two or more steps, click "▸ 2/3 steps" to show or hide them.

### New design, step 4: shopping list and Home
1. Open a shopping list tab. The add field is a line to write on, with a yellow **Add**
   sticker. Type an item and press Enter: it appears on the yellow note below.
2. **On the list** is a single tall sticky note, one item per ruled line, with the bottom
   corner folded. Tick an item: it moves to **Bought today**, crossed off in grey.
3. If something is due to be bought again, it's on a white card with a dashed edge under
   **Probably time again**, with a small **Add** sticker and **Not yet**.
4. On **Home**, each list with something on it shows as a white tag with a dark shadow, e.g.
   "Groceries: 5 items", with the name handwritten. Clicking the name opens the list.

### New design, step 5: toasts
1. Mark a task done. A white card slides up at the bottom: a small DONE stamp, **“Name”
   done.** and when it's next due, with a yellow **Undo** sticker and a ✕.
2. Click **Undo**: the task goes back. Or wait: the toast goes after a few seconds.
3. To see the error version, go offline (in the browser's dev tools) and mark a task done: a
   light red card with red "COULDN'T SAVE" tape explains what went wrong.
4. On a phone, the toast sits just above the bottom tab bar.

### New design, step 6: dialogs
1. Open a task's **Edit**. It's a lined notepad page with tape at the top: "EDIT TASK" small
   at the top, the name big and handwritten on a line, then Repeats / One-off tabs.
2. Click **Repeats** ("Every week"): under it, "Every − 1 +" with day / week / month, and
   Daily · Weekly · Biweekly · Monthly. Click **Biweekly**: a loop draws itself round it and
   the row says "Every 2 weeks". Click the row again to close it.
3. Click **Counted from**: two options with circles. Pick **Fixed dates**.
4. Click **Next due**: Today · Tomorrow · In a week, and a calendar. Use ‹ › to change
   month, and click a day: it's circled, and the row shows the date. Past days are grey but
   can be picked.
5. Under **STEPS**, click a step's arrow: **Every time · This time** and **remove step…**.
   Pick **This time**: "(this time)" appears after the step. Click **remove step…**, then
   **skip this time**: the step is crossed out with **restore** beside it.
6. Click **Delete** (red, bottom left): a white card with red "CAN'T BE UNDONE" tape asks
   first, with a red **Delete task** sticker. Click **Cancel** to go back to the form.
7. Make a one-off: its **Due date** says "None", and its picker has **No due date** too.
8. Mark a task done, then click "Done today": a yellow sticky note asks when you did it,
   with a white **Save** sticker.
9. Add a category, and rename one: both are notepad pages too, with Chores / Shopping list
   as tabs when adding. Delete a category: the warning card's button says **Delete
   category** (or **Delete list** for a shopping list).
10. On a shopping list, click an item's pencil: its name, note and "Usually need it again
    after" are on the notepad lines. **Forget** asks on a warning card.

### New design, step 7: theme picker
1. On a computer, click **Theme** in the top bar (left of Sign out). A white card opens
   with six mini sticky notes; yellow has a tick.
2. Click **Mint green**: the notes, stickers, tabs and logo all turn green straight away,
   and the card stays open. Try another, then press Escape (or click outside) to close it.
3. Reload: the page opens in the color you picked, without flashing yellow first.
4. On a phone, the colors are dots between the logo and Sign out. Tap one to switch; the
   current dot has a dark ring.
5. On another device (or another browser), the color is still yellow: it's kept per device.

### Fixes after re-reading DESIGN.md
1. On a shopping list, tick an item: an ink tick is drawn into its hand-drawn box and a pen
   line through its name, then it moves to **Bought today:**.
2. Remove everything from a list: the empty yellow note keeps its lines, with "Nothing on the
   list." and "(add what you need above)" pencilled on them.
3. In **+ Add task**, press **Add task** without a name: the name's line turns red and "Enter
   a name." is handwritten in red under it, after a "!" circle.
4. Go offline and press **Save** in a task's Edit: a light red "COULDN'T SAVE" card appears
   above the buttons, and the form keeps what you typed.
5. On a computer, dialogs are no wider than before the redesign, and a toast is only as wide
   as its message.

### New design, step 8: calendar
1. Open **Calendar** on a phone. The month is a white card taped to the page, with today's
   date circled in brown ink. Days have small marks along the bottom: tape for something due
   (red if overdue), a tick for done, grey dots and circles for later dates, × for missed.
   The key under the card shows what each mark means.
2. Tap a day: the **Day** view opens. The title sits on one of the page's lines, and each
   task is two lines tall, on the lines, with an empty line between tasks.
3. Complete a task there: the DONE stamp lands and the tape says DONE TODAY. Tap the dotted
   "Done today ✎" to change the date.
4. Go to a later day of a task counted from when it's done: it's a dashed pencil outline,
   "Vacuum?", with "ESTIMATE" tape. A fixed-date task's later day is a solid outline with
   "SET DATE" tape; a missed one is crossed out with "MISSED" tape.
5. Switch to **Week**: a row per day; due tasks are small sticky notes with a tab of tape,
   done ones faded with a mini stamp, later ones pencilled. An empty day says "nothing".
6. On a computer, the month shows names: up to three a day, then "+2 more", which turns
   brown with a dotted underline on hover and opens that day.
7. **‹**, **Today** and **›** are handwritten; Today is faded when you're already on today.

### New design, step 9: empty states
1. Add a new category: its tab shows a dashed outline, "Add your first task". Click it: the
   new task form opens.
2. Add one task due today and mark it done: once it has moved to Completed, a big **ALL
   DONE** stamp lands where the tasks were, with "Nothing left here for now." Reload: the
   stamp is there, without landing again.
3. With nothing else due this week, Home shows **ALL CAUGHT UP**. Undo the task: Home lists
   it again. If nothing at all is due this week and nothing was done today, Home says "A
   quiet week ahead." in pencil.
4. On a shopping list, tick off everything: **ALL BOUGHT** is stamped, with the items under
   "Bought today:".
5. Plan a shop and mark it done: "No more shops planned." is pencilled in its place.
6. (With a new account, or after deleting every category) Chores shows a yellow note, "Start
   with a category", with **+ Add a category**; Home shows "No chores yet" with **Go to
   Chores**.

### New design, step 10: loading and error states
1. Reload the app: for a moment the logo note bobs over "Loading…" (on a fast connection it
   may only flash).
2. In the browser's developer tools, set the network to "Slow 4G" and open a chores tab:
   three pulsing placeholder notes show until the tasks arrive.
3. Set the network to "Offline" and open Home: after a few seconds, a card with "COULDN'T
   LOAD" tape says your tasks didn't load. Set it back to online: the tasks appear by
   themselves. Go offline again and switch to another chores tab (don't reload: the app
   can't open offline until Stage 6). When the card shows, go online and press **Try
   again**: the tasks load.
4. (Only if a migration is ever missing) Home shows an orange "NEEDS UPDATING" card saying
   which folder to run the newest file from.

### New design, step 11: sign-in page
1. Sign out. The page shows the logo and "taskmaster", "Your chores, on every device."
   handwritten on a line, and the form on a taped yellow sticky note.
2. Sign in with a wrong password: both lines turn red and "Wrong email or password. Try
   again." appears in red above the button.
3. Sign in properly: the button says "Signing in…", then the app opens.
4. Pick another color, sign out: the sign-in page is in that color.

### New design, step 12: desktop layout
1. On a computer (window wider than 720px), the top bar is one row and the page is a
   centred column, with the red margin line just left of it. Resize the window: the margin
   line follows the column.
2. Home and Chores show the task notes in a grid, two or three across, each slightly
   tilted. On Home the summary and the shopping-list note sit on one row.
3. On Chores, "+ Add task" is next to the category name; Rename and Delete are on the right.
   On a phone, "+ Add task" is on its own line under the name.
4. Open a shopping list on a computer: the add field and On the list are on the left;
   planned shops, "plan a shop", Probably time again and Bought today are on the right.
   On a phone, they're in one column: planned shops, plan a shop, the add field, On the
   list, Probably time again, then Bought today.
5. Tick an item: it appears on the Bought today receipt, crossed off in pencil. Untick it
   on the receipt: it goes back on the list.
6. On a computer, open Edit on a task: the form is 56px from the top and only as tall as
   it needs. Make the window short: the form scrolls inside, with the buttons still at the
   bottom. Delete a task: the warning card is centred.

### New design, step 13: the new tick, and items folding onto the receipt
1. Expand a task's steps and tick one: the box gives a little and the tick is drawn in, the
   name fades, a pen line whips across it, the word jolts and an ink dot appears at the end
   of the line. Reload: the step shows ticked, with the line and dot, without animating.
2. Untick it: the tick, line and dot go at once.
3. On a shopping list, tick an item: the same tick, then the row folds shut, the rows below
   slide up and the item drops onto the Bought today receipt.
4. Untick it on the receipt: it's back on the list at once, its row unfolding.
5. Turn on reduce motion on the device (or in the browser's dev tools) and tick an item: it
   moves to the receipt straight away, with no animation.

### New design, step 14: Settings page
1. On a phone, the top bar has the color dots and a cog (no Sign out). Tap the cog: the
   Settings page opens, and no tab in the bottom bar is highlighted. On a computer, the top
   bar shows the cog and "Settings", highlighted while on the page.
2. Scroll the page: the rows stay on the paper's lines.
3. Pick another note color: the app changes color at once, and the dots show the same one.
4. Animations: with the device's reduce motion on, it starts on **off**. Pick **on**:
   ticking and stamping animate again, even with reduce motion on, also after a reload. Pick
   **off**: everything just appears and the loading logo holds still.
5. Week starts on **Monday**: the calendar's month and week views start on Monday. Pick
   **Sunday** to go back.
6. Bought today clears **after 12 hours**: a ticked item stays on the receipt for 12 hours,
   even past midnight, then leaves without a reload. With **at midnight** (the default), the
   receipt empties when the day changes.
7. **Sign out** signs out and shows the sign-in page.

### New design, step 15: Groceries dialogs
1. On a shopping list, tap an item's pencil. The form says EDIT ITEM, with the name, a note
   line, a small number blank with **days · weeks**, and the hint about learning it from
   your shops.
2. Type 1 and pick **week**, then save. Open it again: 1 week is kept. The tabs say "day /
   week" for 1 and "days / weeks" otherwise.
3. Tap **forget item…**: **forget for good** appears, with the pencilled note under it. Tap
   **forget item…** again to hide it. Tap **forget for good**: the form closes and the item
   is gone, history and all.
4. Tap **plan a shop**. Once: a **Date** row, with the hint under it. Switch to Repeats:
   **Repeats** and **Next shop**, with no "Counted from". Pick a day: Repeats says "Every"
   and that weekday.
5. Edit a planned shop: **Delete** on the left, and **Save**.

### Fixes from design review 2
1. On a phone, open Chores: no scrollbar under the category tabs; with many tabs, they
   scroll sideways by swiping.
2. On a phone, open Edit on a task: the form fills the screen with a small margin, with the
   buttons at the bottom. Add steps: the form stays put.
3. Tap a completed task's "Done today": the date is written out with a calendar icon; tap
   it to pick another day.
4. On a computer, look under the top bar: one line (its border), with the first paper rule
   further down.
5. Settings: "Email" is next to your email (above it on a phone).

### New design, step 3: tabs, top bar and buttons
1. The top bar shows a yellow sticky-note logo and "taskmaster", with "master" in brown. The
   current page (Home, Chores or Calendar) has a small yellow note behind it. Hover over
   another one: a paler note appears behind it.
2. On a phone, the same happens in the bottom tab bar, which has a dark line along its top.
3. On **Chores**, tabs look like white cards with handwritten names; the selected one is a
   yellow note, tilted, with a dark shadow. Drag a tab: it lifts and tilts the other way.
4. The dashed **+** square at the end of the tabs adds a category.
5. The category's name is a big handwritten title, with **Rename** and **Delete** as plain
   text beside it (Delete in red).
6. **+ Add task** looks like a yellow sticker. Press and hold it: it presses into the page.
7. Sign out. The sign-in page shows the new logo, and the browser tab's icon is the new one
   (you may need a hard refresh to see it).

### Homepage (Stage 3)
1. Make sure you have tasks in at least two categories: one overdue, one due today, one due
   in 3 days and one due in 10 days.
2. Go to **Home**. Tasks are in due-date order: the overdue task first, then the one due
   today, then the one due in 3 days. The one due in 10 days isn't listed.
3. The summary line counts them, e.g. "1 overdue · 1 due today · 1 more in the next 7 days ·
   1 due later". Clicking "1 due later" opens Chores.
4. Each task shows its category. Clicking it opens that category's tab.
5. Complete a task from Home. It moves under **Completed**. Un-complete it, and it moves back.
6. Edit a task from Home and change its name. The new name shows straight away.

### Installable app (Stage 6)
The service worker is only in builds: run `npm run build`, then `npm run preview`, and open
the address it prints. To try it on a phone, run `npm run preview -- --host` and open the
network address on the phone (installing needs https or localhost, so on a phone this works
best once the app is deployed).
1. **Chrome or Edge on a computer:** sign in, then open Settings. "The app" section shows
   **Install Taskmaster**. Press it and confirm: Taskmaster opens in its own window with the
   sticky-note icon, and the Install row is gone from Settings.
2. **Android (Chrome):** the same from Settings, or ⋮ → **Add to Home screen**. The icon on the
   home screen is the sticky note, filling the phone's icon shape.
3. **iPhone (Safari):** there's no Install row. Share → **Add to Home Screen**; the icon is the
   sticky note, and the app opens full screen.
4. **Without a connection:** open the app once, then turn on airplane mode (or tick Offline in
   the browser's dev tools, Network tab) and open or reload it. It opens straight away, with
   the "Your tasks didn't load." card on Home. Turn the connection back on: the chores
   appear by themselves.
5. **Updates:** after a new build, the app still opens the old version once, then the new one
   the next time it's opened.

### Reading offline (Stage 6b, part 1)
1. Open the app and look around (Home, a chores tab, a shopping list) so the copy is saved.
2. Turn off the connection (airplane mode, or Offline in the browser's dev tools, Network
   tab). A grey **OFFLINE** tape appears across the bottom of the top bar.
3. Go to other pages, other chores tabs, the calendar and a shopping list: everything shows
   as it was.
4. Tick a task off: it's crossed off straight away and the tape says "OFFLINE · 1 TO SYNC"
   (more in "Changing things offline" below).
5. Turn the connection back on: the tape comes off.
6. With the installed app or `npm run preview`: close it, go offline, and open it again. It
   opens with your chores and the tape. To check opening after the sign-in has run out,
   leave it closed for over an hour first.
7. Change something on another device while this one is open: it shows here within a second
   or two, as before.
8. Sign out, then sign in again: the app loads everything afresh (the copy was deleted).

### Changing things offline (Stage 6b, part 2)
1. Run migration 0008 first.
2. Open a chores tab, then go offline. Tick a task off: it's stamped DONE and moves to
   Completed straight away, and the tape says **OFFLINE · 1 TO SYNC**. Home and the
   calendar show it done too.
3. Still offline: press **Undo** in the message, edit a task, add a step, add a task, add and
   tick off shopping list items. Each shows at once, and the count on the tape goes up.
4. Close the app (or reload the installed app / `npm run preview`) while offline: everything
   is still as you left it.
5. Go online: the tape says **SYNCING** for a moment, then comes off. On another device (or
   after a reload), all the changes are there.
6. Offline, tick a task off; on another device, delete that task; then go online. A "Couldn't
   save" message says the change wasn't saved because the task no longer exists.
7. Offline with changes waiting, sign out from Settings: it asks first. Cancel, go online,
   wait for the tape to come off, then signing out doesn't ask.
8. Online, in the browser's dev tools (Network tab), block requests to your Supabase project
   (right-click a request → Block request domain), but stay online. Tick a task off: no error,
   it's crossed off, and the tape says **1 TO SYNC**. Unblock it: within a few minutes the
   tape comes off and the change is saved.

### Accounts (Stage 7a)
Set up Supabase first (README step 4). Use an address that can get email: with Supabase's
built-in email, one belonging to a member of your Supabase team.
1. Signed out, press **Create an account**. Try a 5-character password: "Use at least 8
   characters." Then a longer one: "Check your email" shows the address.
2. Before opening the email, sign in with that address: "Confirm your email first…". Press
   **Send it again**: "Check your email" again, and a second email arrives.
3. Open the link in the email: the app opens signed in, with Groceries, Laundry and Cleaning.
4. Sign out, press **Create an account** with the same email: "There's already an account
   with this email." **Sign in instead** goes back with the email filled in.
5. **Forgot password?**: enter the email, **Send link**, open the link in the email. "Choose a
   new password" shows the address; save a new one and the app opens. Sign out and sign in
   with the new password.
6. Open the same reset link again: "That link has run out". Enter the email and **Send new
   link**: another reset email arrives.

### Continue with Google (Stage 7b)
Set up Google and Supabase first (README step 4).
1. Signed out, press **Continue with Google**, pick a Google account: the app opens signed
   in. With a Google account that's new to Taskmaster, it starts with Groceries, Laundry and
   Cleaning.
2. Sign out. Press **Continue with Google** again and cancel on Google's page: back on the
   sign-in note with "Couldn't sign in with Google…".
3. With a Google account whose address already has an email account: Continue with Google
   opens that account's chores. Signing in with the email and password still works.
4. Offline (airplane mode), press it: it says you're offline and stays on the page.

### Change password and delete account (Stage 7c)
Run migration 0009 first. Use an account you don't mind losing for step 4.
1. Settings → **change password**. A wrong current password: "That's not your current
   password." The right one and a new one: "Password changed." Sign out, and sign in with
   the new password.
2. With an account made with Google: Settings says **set a password**. Set one, sign out,
   and sign in with the email and that password (Continue with Google still works too).
3. Offline, try both: each says you're offline.
4. **delete account…**: the red sticker does nothing until DELETE is typed. Delete: the
   sign-in page shows, signing in with that account says "Wrong email or password", and in
   Supabase (Authentication → Users, and the tables) it's gone with all its data.

### Top bar hovers
1. With a mouse, hover over the cog (or "Settings" on a wide window) in the top bar: the cog
   turns by one tooth, with nothing highlighted behind it, and turns back when you move away.
2. On a wide window, hover over **Theme**: the bottom of its little note lifts toward you and
   drops back, once each time the pointer arrives.
3. Turn Animations off in Settings and hover again: the cog and the note stay still.

### Sync between devices
1. Open the app in two browsers (or on a phone and a computer) signed in as the same user.
2. Add, complete or un-complete a task in one. The other updates within a second or two.
3. Put the phone to sleep, make a change on the computer, then wake the phone. It shows the change.

### Day rollover
1. Complete a task, then come back the next day, or change your device's date to tomorrow
   and reopen the app.
2. The task is back in the main list at its next due date, and colors have moved on by a day.

## Known limitations
- The app works without an internet connection, and saves changes once it's back. The first
  sign-in on a device needs one.
- iPhones can't install it from the Settings page: use Safari's Share → Add to Home Screen.
- If the same task is edited on two devices at once, the last save wins. A change made
  offline counts as saved when it's sent, once the device is back online.
