import { useMemo, useState } from 'react'
import { classesOn, dayStatus, dipsBelow, firstUpcomingDate, type DayStatus, type SubjectForecast } from '../lib/attendance'
import { addDays, eachDay, formatDate, parseDate, toDateStr, today, WEEKDAYS } from '../lib/dates'
import type { AppStore } from '../lib/store'

const LEGEND: { id: DayStatus; label: string }[] = [
  { id: 'safe', label: 'Safe to skip' },
  { id: 'tight', label: 'Risky: dips below for a while' },
  { id: 'unsafe', label: 'Would drop you below' },
  { id: 'free', label: 'No classes' },
  { id: 'holiday', label: 'Holiday' },
]

function monthStart(d: string) {
  return d.slice(0, 8) + '01'
}

export default function Planner({ store, forecasts }: { store: AppStore; forecasts: SubjectForecast[] }) {
  const { state, togglePlannedSkip } = store
  const todayStr = today()
  const [month, setMonth] = useState(monthStart(todayStr))
  const [selected, setSelected] = useState<string | null>(null)
  const byId = new Map(state.subjects.map((s) => [s.id, s]))

  const days = useMemo(() => {
    const first = parseDate(month)
    const lead = first.getDay()
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
    const cells: (string | null)[] = Array(lead).fill(null)
    for (const d of eachDay(month, toDateStr(last))) cells.push(d)
    return cells
  }, [month])

  const upcomingSafe = useMemo(() => {
    const from = firstUpcomingDate(state, todayStr)
    return eachDay(from, addDays(from, 30))
      .filter((d) => !state.plannedSkips.includes(d) && dayStatus(d, state, forecasts, todayStr) === 'safe')
      .slice(0, 6)
  }, [state, forecasts, todayStr])

  const prevMonth = () => {
    const d = parseDate(month)
    setMonth(toDateStr(new Date(d.getFullYear(), d.getMonth() - 1, 1)))
  }
  const nextMonth = () => {
    const d = parseDate(month)
    setMonth(toDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 1)))
  }

  const sel = selected
  const selClasses = sel ? classesOn(sel, state.timetable, state.settings) : null
  const selStatus = sel ? dayStatus(sel, state, forecasts, todayStr) : null
  const canPlan = selStatus === 'safe' || selStatus === 'tight' || selStatus === 'unsafe'
  const dips = sel && canPlan ? dipsBelow(sel, state, todayStr).map((id) => byId.get(id)?.name ?? id) : []

  return (
    <div className="planner">
      <div className="planner-grid">
        <section className="card calendar-card">
          <div className="cal-head">
            <button aria-label="Previous month" onClick={prevMonth} disabled={month <= monthStart(todayStr)}>‹</button>
            <h2>{formatDate(month, { month: 'long', year: 'numeric' })}</h2>
            <button aria-label="Next month" onClick={nextMonth} disabled={month > state.settings.semesterEnd}>›</button>
          </div>
          <div className="calendar">
            {WEEKDAYS.map((w) => (
              <div key={w} className="cal-dow">{w}</div>
            ))}
            {days.map((d, i) => {
              if (!d) return <div key={`e${i}`} />
              const st = dayStatus(d, state, forecasts, todayStr)
              const planned = state.plannedSkips.includes(d)
              return (
                <button
                  key={d}
                  className={`cal-day ds-${st} ${planned ? 'planned' : ''} ${d === sel ? 'selected' : ''} ${d === todayStr ? 'is-today' : ''}`}
                  onClick={() => setSelected(d)}
                  aria-label={`${formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}: ${st}${planned ? ', planned skip' : ''}`}
                >
                  <span>{Number(d.slice(8))}</span>
                  {planned && <span className="planned-mark">skip</span>}
                </button>
              )
            })}
          </div>
          <ul className="legend">
            {LEGEND.map((l) => (
              <li key={l.id}><span className={`swatch ds-${l.id}`} />{l.label}</li>
            ))}
            <li><span className="swatch planned-swatch" />Planned skip</li>
          </ul>
        </section>

        <aside className="planner-side">
          <section className="card">
            {!sel ? (
              <>
                <h3>Pick a day</h3>
                <p className="muted">Tap any day to see what skipping it would cost, then add it to your plan.</p>
              </>
            ) : (
              <>
                <h3>{formatDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
                {selStatus === 'past' && <p className="muted">This day is already past (or today is marked).</p>}
                {selStatus === 'after' && <p className="muted">After semester end.</p>}
                {selStatus === 'holiday' && <p className="muted">Holiday 🎉</p>}
                {selStatus === 'free' && <p className="muted">No classes on this day.</p>}
                {canPlan && selClasses && (
                  <>
                    <p className={`verdict-line ds-text-${selStatus}`}>
                      {selStatus === 'safe' && '✅ Safe to skip. Every subject stays above the line at semester end.'}
                      {selStatus === 'tight' &&
                        (dips.length > 0
                          ? `⚠️ You'll finish the semester safe, but ${dips.join(' and ')} would drop below the line until you attend more classes. Risky if attendance is checked mid-semester.`
                          : '⚠️ You can skip it, but it uses the last spare class in a subject.')}
                      {selStatus === 'unsafe' && '⛔ Skipping this day would leave a subject below the line at semester end.'}
                    </p>
                    <ul className="day-classes">
                      {[...selClasses].map(([id, n]) => {
                        const f = forecasts.find((x) => x.subject.id === id)
                        const planned = state.plannedSkips.includes(sel)
                        const left = f ? (planned ? f.budgetAfterPlan : f.budgetAfterPlan - n) : 0
                        return (
                          <li key={id}>
                            <span className="dot" style={{ background: byId.get(id)?.color }} />
                            <span>{byId.get(id)?.name} × {n}</span>
                            <span className={left < 0 ? 'danger' : 'muted'}>{left < 0 ? `${-left} over` : `${left} spare after`}</span>
                          </li>
                        )
                      })}
                    </ul>
                    <button className={state.plannedSkips.includes(sel) ? '' : 'primary'} onClick={() => togglePlannedSkip(sel)}>
                      {state.plannedSkips.includes(sel) ? 'Remove from plan' : 'Add to my skip plan'}
                    </button>
                  </>
                )}
              </>
            )}
          </section>

          {upcomingSafe.length > 0 && (
            <section className="card">
              <h3>Next safe days</h3>
              <div className="chips">
                {upcomingSafe.map((d) => (
                  <button key={d} onClick={() => { setSelected(d); setMonth(monthStart(d)) }}>
                    {formatDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </button>
                ))}
              </div>
            </section>
          )}

          {state.plannedSkips.length > 0 && (
            <section className="card">
              <h3>Your plan ({state.plannedSkips.length} day{state.plannedSkips.length === 1 ? '' : 's'})</h3>
              <ul className="plan-list">
                {state.plannedSkips.map((d) => (
                  <li key={d}>
                    <span>{formatDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                    <button className="link" onClick={() => togglePlannedSkip(d)}>Remove</button>
                  </li>
                ))}
              </ul>
              <p className="muted small">Plans are checked against your attendance at semester end, assuming you attend every other class.</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
