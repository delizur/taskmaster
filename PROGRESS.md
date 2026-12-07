# Taskmaster progress

This file tracks what has been built, what's coming next, and how to check that each feature
works. It's updated alongside every change. Setup instructions are in [README.md](README.md).

**Current status:** Stage 3 (homepage) is complete, along with collapsible steps, editable
completion dates, steps that can change from one time to the next with a quick "Add step"
button, and a Taskmaster logo. These last two are in review. All 21 browser tests and 60
unit tests pass against the Supabase project. Stage 4 (calendar) is next.

**Placeholder:** the **Calendar** tab shows only a heading and a line of text until Stage 4
fills it in.

## Database migrations

Run each file in the Supabase SQL Editor once, in order. When an update adds a new file, run
only that one.

| File                                                                         | Added in | What it does                                                                          |
| ---------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| [0001_init.sql](supabase/migrations/0001_init.sql)                           | Stage 1  | Tables, per-user security, live sync, default categories for new users                |
| [0002_complete_task.sql](supabase/migrations/0002_complete_task.sql)         | Stage 2  | Completing and undoing a task in a single transaction                                 |
| [0003_completion_history.sql](supabase/migrations/0003_completion_history.sql) | Stage 2  | Completions remember the schedule they replaced (undo from any device) and the due date they satisfied |
| [0004_completion_date.sql](supabase/migrations/0004_completion_date.sql)     | After Stage 3 | Changing the day a task was done, with the next due date following it           |

If you see "The database needs updating" in the app, a migration hasn't been run yet.

## Changes made

### Stage 1: setup, sign-in and categories
- React + TypeScript + Vite app, with data stored in Supabase and synced live between devices.
- Sign-in with email and password. Users are created in the Supabase dashboard until public
  sign-up arrives (Stage 6).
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
- On the calendar (Stage 4), a completion will show on the day it was done.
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

## Upcoming stages

| Stage | What                                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------------------- |
| 4     | **Calendar:** month, week and day views. Upcoming occurrences, plus past completed (crossed off) and uncompleted tasks when you go back in time |
| 5     | **Installable app (PWA):** add to your phone's home screen, app icon (a proper logo to replace the placeholder check mark), faster loading                                       |
| 6     | **Accounts:** public sign-up with email and password or Google, plus password reset                           |
| 7     | **Households (later):** shared household chores alongside personal ones                                        |

Decided for Stage 4: a completion appears on the calendar on the day it was done, and its date
can be changed from there too.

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
