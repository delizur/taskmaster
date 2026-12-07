# Taskmaster progress

This file tracks what has been built, what's coming next, and how to check that each feature
works. It's updated alongside every change. Setup instructions are in [README.md](README.md).

**Current status:** Stage 3 (homepage) is complete, along with collapsible steps, editable
completion dates, steps that can change from one time to the next with a quick "Add step"
button, a placeholder logo, and Stage 4a (one-off tasks and fixed schedules). **Stage 4b
(shopping lists), reordering tabs by dragging, Stage 4c (planned shops) and Stage 5 (the
calendar) are built and in review.** All 39 browser tests and 121 unit tests pass against the
Supabase project, with migrations up to 0007 (4c and 5 need no new migration). Next is Stage 6,
the installable app.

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

## Upcoming stages

| Stage | What                                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------------------- |
| 4     | **Chore types,** in three parts reviewed one at a time (details below): **4a** one-off tasks and fixed schedules (done), **4b** shopping lists (built), **4c** planned shops (built) |
| 5     | **Calendar** (built): month, week and day views of what's due, done, coming up (estimated where it depends on when it's done) and missed |
| 6     | **Installable app (PWA):** add to your phone's home screen, app icon (a proper logo to replace the placeholder check mark), faster loading |
| 7     | **Accounts:** public sign-up with email and password or Google, plus password reset |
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
1. Open **Calendar**. It shows this month with today circled. On a phone, days show colored
   dots instead of names.
2. Click a task's name in a day: its edit window opens, and closing it leaves you on the month.
   Click elsewhere in a day (or tap a day on a phone): the **Day** view opens for it, and the
   back button returns to the month.
3. A weekly task counted from when it's done (e.g. Vacuum) shows in color on its due date, then
   dashed and grey on the following weeks. Open one of those days: the card says "Estimated ·
   If it's done on time".
4. A fixed-date task (e.g. Bins out every Tuesday) shows every Tuesday in grey, not dashed.
5. An overdue task is red on the day it was due and on today.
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

### Logo
1. The top bar shows the check-mark logo left of "Taskmaster", on phones too.
2. Sign out. The sign-in page shows it left of the title, and the browser tab uses it as
   its icon (you may need a hard refresh to see the new tab icon).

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

### Sync between devices
1. Open the app in two browsers (or on a phone and a computer) signed in as the same user.
2. Add, complete or un-complete a task in one. The other updates within a second or two.
3. Put the phone to sleep, make a change on the computer, then wake the phone. It shows the change.

### Day rollover
1. Complete a task, then come back the next day, or change your device's date to tomorrow
   and reopen the app.
2. The task is back in the main list at its next due date, and colors have moved on by a day.

## Known limitations
- You need an internet connection to load or change tasks.
- If the same task is edited on two devices at once, the last save wins.
