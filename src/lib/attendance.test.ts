import { describe, expect, it } from 'vitest'
import {
  applyMark,
  canSkipNow,
  classesOn,
  dayStatus,
  dipsBelow,
  forecast,
  mustAttend,
  percent,
  remainingClasses,
  semesterBudget,
  type State,
} from './attendance'

describe('percent', () => {
  it('is 100 with no classes yet', () => expect(percent(0, 0)).toBe(100))
  it('computes a ratio', () => expect(percent(3, 4)).toBe(75))
})

describe('canSkipNow', () => {
  it('30/36 at 75% allows 4 skips (30/40 = 75%)', () => expect(canSkipNow(30, 36, 75)).toBe(4))
  it('exactly at 75% allows none', () => expect(canSkipNow(30, 40, 75)).toBe(0))
  it('below the line allows none', () => expect(canSkipNow(20, 40, 75)).toBe(0))
  it('works for 80%', () => expect(canSkipNow(40, 45, 80)).toBe(5)) // 40/50 = 80%
  it('the answer is the largest safe number', () => {
    for (const [a, t, r] of [[17, 20, 75], [50, 60, 75], [9, 10, 85]]) {
      const k = canSkipNow(a, t, r)
      expect(percent(a, t + k)).toBeGreaterThanOrEqual(r)
      expect(percent(a, t + k + 1)).toBeLessThan(r)
    }
  })
})

describe('mustAttend', () => {
  it('is 0 when already safe', () => expect(mustAttend(30, 36, 75)).toBe(0))
  it('20/30 at 75% needs 10 (30/40)', () => expect(mustAttend(20, 30, 75)).toBe(10))
  it('rounds up', () => expect(mustAttend(20, 29, 75)).toBe(7)) // 27/36 = 75%
  it('is Infinity when 100% is required after a miss', () => expect(mustAttend(9, 10, 100)).toBe(Infinity))
  it('the answer is the smallest number that gets back', () => {
    for (const [a, t, r] of [[10, 20, 75], [33, 50, 75], [5, 12, 80]]) {
      const n = mustAttend(a, t, r)
      expect(percent(a + n, t + n)).toBeGreaterThanOrEqual(r)
      expect(percent(a + n - 1, t + n - 1)).toBeLessThan(r)
    }
  })
})

describe('semesterBudget', () => {
  it('30/36 with 24 left at 75%: can miss 9 (45/60)', () => expect(semesterBudget(30, 36, 24, 75)).toBe(9))
  it('is negative when short even attending everything', () => expect(semesterBudget(10, 30, 5, 75)).toBeLessThan(0))
})

describe('applyMark', () => {
  const s = { id: 'a', name: 'A', color: '#000', attended: 5, total: 6 }
  it('present adds to both', () => expect(applyMark(s, 'present')).toMatchObject({ attended: 6, total: 7 }))
  it('absent adds to total only', () => expect(applyMark(s, 'absent')).toMatchObject({ attended: 5, total: 7 }))
  it('cancelled changes nothing', () => expect(applyMark(s, 'cancelled')).toMatchObject({ attended: 5, total: 6 }))
  it('can be undone', () => expect(applyMark(applyMark(s, 'present'), 'present', -1)).toMatchObject({ attended: 5, total: 6 }))
})

// 2027-01-04 is a Monday.
function makeState(overrides: Partial<State> = {}): State {
  const timetable: string[][] = [[], ['os', 'os', 'dbms'], ['dbms'], [], ['os'], [], []]
  return {
    subjects: [
      { id: 'os', name: 'OS', color: '#f00', attended: 15, total: 20 }, // exactly 75%
      { id: 'dbms', name: 'DBMS', color: '#00f', attended: 20, total: 20 }, // 100%
    ],
    timetable,
    settings: { required: 75, semesterEnd: '2027-01-17', holidays: [] },
    log: [],
    plannedSkips: [],
    ...overrides,
  }
}

describe('timetable projection', () => {
  it('counts classes on a day', () => {
    const c = classesOn('2027-01-04', makeState().timetable, makeState().settings)
    expect(c.get('os')).toBe(2)
    expect(c.get('dbms')).toBe(1)
  })
  it('skips holidays and days after semester end', () => {
    const s = makeState({ settings: { required: 75, semesterEnd: '2027-01-17', holidays: ['2027-01-04'] } })
    expect(classesOn('2027-01-04', s.timetable, s.settings).size).toBe(0)
    expect(classesOn('2027-01-18', s.timetable, s.settings).size).toBe(0)
  })
  it('counts remaining classes over two weeks', () => {
    const rem = remainingClasses(makeState(), '2027-01-04')
    expect(rem.get('os')).toBe(6) // (2 Mon + 1 Thu) x 2 weeks
    expect(rem.get('dbms')).toBe(4) // (1 Mon + 1 Tue) x 2 weeks
  })
})

describe('forecast and day status', () => {
  const todayStr = '2027-01-04'
  it('OS at exactly 75% with 6 left can miss 1 (20/26 = 76.9%, 19/26 = 73%)', () => {
    const f = forecast(makeState(), todayStr).find((x) => x.subject.id === 'os')!
    expect(f.budget).toBe(1)
    expect(f.canSkipNow).toBe(0)
  })
  it('Monday (2 OS hours) is unsafe, Thursday (1 OS hour) is tight, Tuesday (DBMS only) is safe', () => {
    const s = makeState()
    const f = forecast(s, todayStr)
    expect(dayStatus('2027-01-04', s, f, todayStr)).toBe('unsafe')
    expect(dayStatus('2027-01-07', s, f, todayStr)).toBe('tight')
    expect(dayStatus('2027-01-05', s, f, todayStr)).toBe('safe')
    expect(dayStatus('2027-01-06', s, f, todayStr)).toBe('free')
    expect(dayStatus('2027-01-20', s, f, todayStr)).toBe('after')
  })
  it('planning a skip uses up the budget for other days', () => {
    const s = makeState({ plannedSkips: ['2027-01-07'] })
    const f = forecast(s, todayStr)
    expect(f.find((x) => x.subject.id === 'os')!.budgetAfterPlan).toBe(0)
    expect(dayStatus('2027-01-07', s, f, todayStr)).toBe('tight') // the planned day itself still fits
    expect(dayStatus('2027-01-14', s, f, todayStr)).toBe('unsafe') // the next Thursday no longer does
  })
  it('starts counting from tomorrow once today is marked', () => {
    const s = makeState({ log: [{ date: todayStr, subjectId: 'os', slot: 0, mark: 'present' }] })
    const f = forecast(s, todayStr).find((x) => x.subject.id === 'os')!
    expect(f.remaining).toBe(4)
    expect(dayStatus(todayStr, s, forecast(s, todayStr), todayStr)).toBe('past')
  })
})

describe('dipsBelow', () => {
  const todayStr = '2027-01-04'
  it('OS at exactly 75%: skipping Monday dips below, Tuesday has no OS', () => {
    const s = makeState()
    expect(dipsBelow('2027-01-04', s, todayStr)).toEqual(['os'])
    expect(dipsBelow('2027-01-05', s, todayStr)).toEqual([])
  })
  it('counts classes attended before the day: by next Monday OS has room for one skip but not two', () => {
    // 15/20 + Mon 2 + Thu 1 attended = 18/23. Skipping 2 → 18/25 = 72% (dips). With a 70% rule → fine.
    const s = makeState()
    expect(dipsBelow('2027-01-11', s, todayStr)).toEqual(['os'])
    const lenient = makeState({ settings: { required: 70, semesterEnd: '2027-01-17', holidays: [] } })
    expect(dipsBelow('2027-01-11', lenient, todayStr)).toEqual([])
  })
  it('a safe-by-semester-end day that dips below now is shown as tight', () => {
    const s = makeState({ subjects: [
      { id: 'os', name: 'OS', color: '#f00', attended: 15, total: 20 },
      { id: 'dbms', name: 'DBMS', color: '#00f', attended: 15, total: 20 }, // exactly 75%, 4 DBMS classes left
    ] })
    const f = forecast(s, todayStr)
    expect(f.find((x) => x.subject.id === 'dbms')!.budget).toBe(1) // 19/24 = 79%, 18/24 = 75%
    expect(dayStatus('2027-01-05', s, f, todayStr)).toBe('tight')
  })
})
