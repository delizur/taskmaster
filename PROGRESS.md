# Taskmaster progress

This file tracks what has been built, what's coming next, and how to check that each feature
works. It's updated alongside every change. Setup instructions are in [README.md](README.md).

**Current status:** Stage 2 is complete and in review. Stage 3 (homepage) is next.

## Database migrations

Run each file in the Supabase SQL Editor once, in order. When an update adds a new file, run
only that one.

| File                                                                         | Added in | What it does                                                                          |
| ---------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| [0001_init.sql](supabase/migrations/0001_init.sql)                           | Stage 1  | Tables, per-user security, live sync, default categories for new users                |
| [0002_complete_task.sql](supabase/migrations/0002_complete_task.sql)         | Stage 2  | Completing and undoing a task in a single transaction                                 |
| [0003_completion_history.sql](supabase/migrations/0003_completion_history.sql) | Stage 2  | Completions remember the schedule they replaced (undo from any device) and the due date they satisfied |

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

## Upcoming stages

| Stage | What                                                                                                        |
| ----- | ----------------------------------------------------------------------------------------------------------- |
| 3     | **Homepage:** tasks from every category that are overdue or due within 7 days, most urgent first, with today's completed tasks under Completed |
| 4     | **Calendar:** month, week and day views. Upcoming occurrences, plus past completed (crossed off) and uncompleted tasks when you go back in time |
| 5     | **Installable app (PWA):** add to your phone's home screen, app icon, faster loading                                       |
| 6     | **Accounts:** public sign-up with email and password or Google, plus password reset                           |
| 7     | **Households (later):** shared household chores alongside personal ones                                        |

Open question for Stage 4: should a late completion appear on the calendar on the day it was
due, or on the day it was done?

## Test steps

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
6. Add a task with the steps "Kitchen", "Hall" and "Stairs". Each step's checkbox saves
   immediately, and the card shows "1/3 steps" and so on.
7. Delete a task from its Edit dialog. It asks you to confirm first.

### Completing tasks (Stage 2)
1. Click the round check on "Dust". It moves under **Completed**, crossed off, showing
   "Done today · Next due …" a week from today. A toast confirms the date.
2. Click the green check on "Dust". It returns to the main list, red and overdue again.
3. Complete "Dust" again and press **Undo** in the toast. The result is the same as step 2.
4. On the task with steps, tick all three. Ticking the last one completes the task.
   Un-complete it, and its steps come back with the last one unticked.
5. If every task in a category is completed, the list says "All done here for now."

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
