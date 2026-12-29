# AttendSafe

**🔗 Live app: [attendsafe.onrender.com](https://attendsafe.onrender.com)**. Click "Try with sample data" to explore, or set up your own subjects in a minute.

**Know exactly how many classes you can skip and still stay above 75%.**

Most colleges in India need 75% attendance per subject. Students usually work out "can I skip tomorrow?" in their heads or in a messy spreadsheet. AttendSafe works it out exactly, from your real timetable, for every day until the semester ends.

## Features

- **Skip count per subject.** "You can skip 3 more DBMS classes right now", or "attend the next 2 ML classes in a row to get back to 75%".
- **Semester forecast.** It projects your timetable to the last day of classes, skipping holidays, so you see how many classes are left, how many you can still miss, and your best possible final percentage.
- **Safe-day calendar.** Every upcoming day is coloured by what skipping it would do:
  - 🟢 **Safe:** every subject stays above the line, now and at semester end.
  - 🟠 **Risky:** you finish safe, but some subject dips below the line for a while (it matters if attendance is checked mid-semester), or it uses a subject's last spare class.
  - 🔴 **Unsafe:** a subject would finish the semester below the line.
- **Skip planner.** Add days to a plan (a trip, a fest, a long weekend). Every number updates, and the calendar re-checks the other days against what's left.
- **Two-tap marking.** Today's timetable is ready to mark. Tap Present, Absent or Cancelled (cancelled classes don't count), or mark the whole day at once. Every mark can be undone.
- **Per-subject rules.** Labs that need 80%? Set it per subject.
- **Private by design.** No account and no server. Everything is stored in your browser, with export and import to move to a new phone. It can be installed to the home screen.

## The maths

With `a` classes attended out of `t` held, and `r` the required percentage:

| Question | Formula |
| --- | --- |
| Classes you can skip in a row now | `floor((100a − r·t) / r)` |
| Classes to attend in a row to recover | `ceil((r·t − 100a) / (100 − r))` |
| Classes you can still miss this semester, with `R` left | `floor((100(a + R) − r(t + R)) / 100)` |

`R` comes from projecting the weekly timetable over each remaining day, leaving out holidays. The "dips below" check replays the days before a date (attending every class except planned skips) and tests the percentage just after it. All of this is pure TypeScript in [`src/lib/attendance.ts`](src/lib/attendance.ts), with unit tests in [`attendance.test.ts`](src/lib/attendance.test.ts) that also check each answer is the tightest possible.

## Tech stack

React 19, TypeScript, Vite and Vitest. No backend: state lives in `localStorage`. It's deployed as a static site on Render.

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests for the attendance maths
npm run build   # production build in dist/
```

## Deploy

The repo includes a Render Blueprint ([`render.yaml`](render.yaml)) for a free static site. In Render, choose **New → Blueprint** and pick this repo. Render runs the tests, builds the site and serves `dist/`.

## Project structure

```
src/
  lib/
    attendance.ts       all attendance maths (pure functions)
    attendance.test.ts  unit tests
    dates.ts            local-date helpers (YYYY-MM-DD strings, no time-zone bugs)
    store.ts            app state and localStorage persistence, sample data
  components/
    Welcome.tsx         landing screen
    Dashboard.tsx       overall status and a card per subject
    Today.tsx           mark today's classes, recent marks with undo
    Planner.tsx         safe-day calendar and skip plan
    Setup.tsx           subjects, weekly timetable, semester dates, holidays, backup
    Ring.tsx            percentage ring with a tick at the required line
```

## Disclaimer

AttendSafe is a planning tool. Your college's official attendance record is what counts, so keep the numbers here in sync with your portal. Rules on medical leave, OD and condonation vary by college.
