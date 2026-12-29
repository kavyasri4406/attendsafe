// App state, saved in localStorage. No accounts, no server.
import { useCallback, useEffect, useState } from 'react'
import { applyMark, type LogEntry, type Mark, type State, type Subject } from './attendance'
import { addDays, today, type DateStr } from './dates'

const KEY = 'attendsafe:v1'

export const COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#84cc16', '#f97316', '#14b8a6']

export function emptyState(): State {
  return {
    subjects: [],
    timetable: [[], [], [], [], [], [], []],
    settings: { required: 75, semesterEnd: addDays(today(), 90), holidays: [] },
    log: [],
    plannedSkips: [],
  }
}

export function demoState(): State {
  const subjects: Subject[] = [
    { id: 'dbms', name: 'DBMS', color: COLORS[0], attended: 31, total: 38 },
    { id: 'os', name: 'Operating Systems', color: COLORS[1], attended: 27, total: 36 },
    { id: 'cn', name: 'Computer Networks', color: COLORS[2], attended: 34, total: 37 },
    { id: 'ml', name: 'Machine Learning', color: COLORS[3], attended: 22, total: 30 },
    { id: 'lab', name: 'DBMS Lab', color: COLORS[4], attended: 10, total: 12, required: 80 },
  ]
  const t = today()
  return {
    subjects,
    timetable: [
      [],
      ['dbms', 'os', 'cn', 'ml'],
      ['os', 'ml', 'lab', 'lab'],
      ['dbms', 'cn', 'os'],
      ['ml', 'dbms', 'cn'],
      ['os', 'dbms', 'ml'],
      [],
    ],
    settings: { required: 75, semesterEnd: addDays(t, 56), holidays: [addDays(t, 17), addDays(t, 18)] },
    log: [],
    plannedSkips: [],
  }
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...emptyState(), ...JSON.parse(raw) }
  } catch {
    /* fall through to a fresh state */
  }
  return emptyState()
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 9)
}

export function useAppState() {
  const [state, setState] = useState<State>(load)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state))
  }, [state])

  /** Mark one class. Marking the same slot again replaces the earlier mark; passing null clears it. */
  const mark = useCallback((date: DateStr, slot: number, subjectId: string, value: Mark | null) => {
    setState((s) => {
      const prev = s.log.find((e) => e.date === date && e.slot === slot)
      let subjects = s.subjects
      const adjust = (id: string, m: Mark, dir: 1 | -1) => {
        subjects = subjects.map((sub) => (sub.id === id ? applyMark(sub, m, dir) : sub))
      }
      if (prev) adjust(prev.subjectId, prev.mark, -1)
      let log = s.log.filter((e) => e !== prev)
      if (value) {
        adjust(subjectId, value, 1)
        log = [...log, { date, slot, subjectId, mark: value } satisfies LogEntry]
      }
      // A day you attended is no longer a planned skip.
      const plannedSkips = value ? s.plannedSkips.filter((d) => d !== date) : s.plannedSkips
      return { ...s, subjects, log, plannedSkips }
    })
  }, [])

  const togglePlannedSkip = useCallback((date: DateStr) => {
    setState((s) => ({
      ...s,
      plannedSkips: s.plannedSkips.includes(date) ? s.plannedSkips.filter((d) => d !== date) : [...s.plannedSkips, date].sort(),
    }))
  }, [])

  return { state, setState, mark, togglePlannedSkip }
}

export type AppStore = ReturnType<typeof useAppState>
