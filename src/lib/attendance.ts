// All the attendance maths. Pure functions, no React, fully unit-tested.
import { addDays, eachDay, weekday, type DateStr } from './dates'

export interface Subject {
  id: string
  name: string
  color: string
  attended: number
  total: number
  required?: number // per-subject override of the required percentage
}

export interface Settings {
  required: number // required attendance, in percent (e.g. 75)
  semesterEnd: DateStr
  holidays: DateStr[]
}

/** Classes per weekday: timetable[2] = ['os', 'os', 'dbms'] means two OS hours and one DBMS hour every Tuesday. */
export type Timetable = string[][]

export type Mark = 'present' | 'absent' | 'cancelled'

export interface LogEntry {
  date: DateStr
  subjectId: string
  slot: number // position in that day's timetable
  mark: Mark
}

export interface State {
  subjects: Subject[]
  timetable: Timetable
  settings: Settings
  log: LogEntry[]
  plannedSkips: DateStr[] // whole days the student plans to miss
}

export function percent(attended: number, total: number): number {
  return total === 0 ? 100 : (attended / total) * 100
}

export function requiredFor(subject: Subject, settings: Settings): number {
  return subject.required ?? settings.required
}

/**
 * Classes you can miss in a row right now and still be at or above `req`%.
 * Solves attended / (total + k) >= req/100 in integers.
 */
export function canSkipNow(attended: number, total: number, req: number): number {
  if (req <= 0) return Infinity
  return Math.max(0, Math.floor((100 * attended - req * total) / req))
}

/**
 * Classes you must attend in a row to get back to `req`%.
 * Solves (attended + n) / (total + n) >= req/100. Infinity if it can never happen (req = 100 and a class was missed).
 */
export function mustAttend(attended: number, total: number, req: number): number {
  const deficit = req * total - 100 * attended
  if (deficit <= 0) return 0
  if (req >= 100) return Infinity
  return Math.ceil(deficit / (100 - req))
}

/** Is there a class of any subject on this date (not a holiday, not after semester end)? */
function isTeachingDay(date: DateStr, settings: Settings): boolean {
  return date <= settings.semesterEnd && !settings.holidays.includes(date)
}

/** Classes of each subject on one date, from the weekly timetable. */
export function classesOn(date: DateStr, timetable: Timetable, settings: Settings): Map<string, number> {
  const counts = new Map<string, number>()
  if (!isTeachingDay(date, settings)) return counts
  for (const id of timetable[weekday(date)] ?? []) counts.set(id, (counts.get(id) ?? 0) + 1)
  return counts
}

/** The first date whose classes are still in the future: today, unless today is already marked. */
export function firstUpcomingDate(state: State, todayStr: DateStr): DateStr {
  const markedToday = state.log.some((e) => e.date === todayStr)
  return markedToday ? addDays(todayStr, 1) : todayStr
}

/** Remaining classes per subject from `from` to semester end. */
export function remainingClasses(state: State, from: DateStr): Map<string, number> {
  const counts = new Map<string, number>()
  for (const date of eachDay(from, state.settings.semesterEnd)) {
    for (const [id, n] of classesOn(date, state.timetable, state.settings)) counts.set(id, (counts.get(id) ?? 0) + n)
  }
  return counts
}

export interface SubjectForecast {
  subject: Subject
  required: number
  current: number // percent now
  canSkipNow: number
  mustAttend: number
  remaining: number // classes left this semester
  /** Classes you can still miss this semester and finish at or above required. Negative = short even if you attend everything. */
  budget: number
  /** Budget left after the days you have planned to skip. */
  budgetAfterPlan: number
  plannedMisses: number
  bestFinal: number // final percent if you attend every remaining class
  finalIfPlan: number // final percent if you skip only the planned days
}

/**
 * Semester budget: the largest s with (attended + remaining - s) / (total + remaining) >= req/100.
 */
export function semesterBudget(attended: number, total: number, remaining: number, req: number): number {
  return Math.floor((100 * (attended + remaining) - req * (total + remaining)) / 100)
}

export function forecast(state: State, todayStr: DateStr): SubjectForecast[] {
  const from = firstUpcomingDate(state, todayStr)
  const remaining = remainingClasses(state, from)
  const planned = new Map<string, number>()
  for (const date of state.plannedSkips) {
    if (date < from) continue
    for (const [id, n] of classesOn(date, state.timetable, state.settings)) planned.set(id, (planned.get(id) ?? 0) + n)
  }
  return state.subjects.map((subject) => {
    const req = requiredFor(subject, state.settings)
    const { attended: a, total: t } = subject
    const rem = remaining.get(subject.id) ?? 0
    const miss = planned.get(subject.id) ?? 0
    const budget = semesterBudget(a, t, rem, req)
    return {
      subject,
      required: req,
      current: percent(a, t),
      canSkipNow: canSkipNow(a, t, req),
      mustAttend: mustAttend(a, t, req),
      remaining: rem,
      budget,
      budgetAfterPlan: budget - miss,
      plannedMisses: miss,
      bestFinal: percent(a + rem, t + rem),
      finalIfPlan: percent(a + rem - miss, t + rem),
    }
  })
}

export type DayStatus = 'past' | 'holiday' | 'free' | 'safe' | 'tight' | 'unsafe' | 'after'

/**
 * Subjects whose percentage would drop below required right after skipping this day, assuming you attend
 * every class between now and then except other planned skips. You may still recover by semester end.
 */
export function dipsBelow(date: DateStr, state: State, todayStr: DateStr): string[] {
  const from = firstUpcomingDate(state, todayStr)
  const counts = new Map(state.subjects.map((s) => [s.id, { a: s.attended, t: s.total }]))
  for (const d of eachDay(from, addDays(date, -1))) {
    const skip = state.plannedSkips.includes(d)
    for (const [id, n] of classesOn(d, state.timetable, state.settings)) {
      const c = counts.get(id)
      if (!c) continue
      c.t += n
      if (!skip) c.a += n
    }
  }
  const out: string[] = []
  for (const [id, n] of classesOn(date, state.timetable, state.settings)) {
    const s = state.subjects.find((x) => x.id === id)
    const c = counts.get(id)
    if (s && c && percent(c.a, c.t + n) < requiredFor(s, state.settings)) out.push(id)
  }
  return out
}

/**
 * Can you skip this whole day, on top of the days already planned?
 *  safe: every subject stays above the line, now and at semester end;
 *  tight: you finish above the line, but it uses a subject's last spare class or dips you below for a while;
 *  unsafe: some subject would finish the semester below the line.
 */
export function dayStatus(date: DateStr, state: State, forecasts: SubjectForecast[], todayStr: DateStr): DayStatus {
  if (date > state.settings.semesterEnd) return 'after'
  if (date < firstUpcomingDate(state, todayStr)) return 'past'
  if (state.settings.holidays.includes(date)) return 'holiday'
  const classes = classesOn(date, state.timetable, state.settings)
  if (classes.size === 0) return 'free'
  const alreadyPlanned = state.plannedSkips.includes(date)
  let tight = false
  for (const [id, n] of classes) {
    const f = forecasts.find((x) => x.subject.id === id)
    if (!f) continue
    // If this day is already planned, its classes are already subtracted from the budget.
    const left = alreadyPlanned ? f.budgetAfterPlan : f.budgetAfterPlan - n
    if (left < 0) return 'unsafe'
    if (left === 0) tight = true
  }
  if (!tight && dipsBelow(date, state, todayStr).length > 0) tight = true
  return tight ? 'tight' : 'safe'
}

/** Apply one mark to a subject's counts. Cancelled classes don't count either way. */
export function applyMark(subject: Subject, mark: Mark, direction: 1 | -1 = 1): Subject {
  if (mark === 'cancelled') return subject
  return {
    ...subject,
    total: subject.total + direction,
    attended: subject.attended + (mark === 'present' ? direction : 0),
  }
}
