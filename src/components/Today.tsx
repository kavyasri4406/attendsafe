import { useState } from 'react'
import type { Mark } from '../lib/attendance'
import { addDays, formatDate, today, weekday, WEEKDAYS_LONG } from '../lib/dates'
import type { AppStore } from '../lib/store'

const MARKS: { id: Mark; label: string; short: string }[] = [
  { id: 'present', label: 'Present', short: '✓' },
  { id: 'absent', label: 'Absent', short: '✗' },
  { id: 'cancelled', label: 'Cancelled', short: '–' },
]

export default function Today({ store }: { store: AppStore }) {
  const { state, mark } = store
  const [date, setDate] = useState(today())
  const isHoliday = state.settings.holidays.includes(date)
  const slots = state.timetable[weekday(date)] ?? []
  const byId = new Map(state.subjects.map((s) => [s.id, s]))
  const marks = new Map(state.log.filter((e) => e.date === date).map((e) => [e.slot, e.mark]))
  const unmarked = slots.filter((_, i) => !marks.has(i)).length
  const recent = [...state.log].sort((a, b) => (a.date === b.date ? b.slot - a.slot : b.date.localeCompare(a.date))).slice(0, 8)

  function markAll(m: Mark) {
    slots.forEach((id, i) => {
      if (!marks.has(i)) mark(date, i, id, m)
    })
  }

  return (
    <div className="today">
      <section className="card">
        <div className="date-nav">
          <button aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>‹</button>
          <div className="date-title">
            <h2>{date === today() ? 'Today' : WEEKDAYS_LONG[weekday(date)]}</h2>
            <span className="muted">{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          </div>
          <button aria-label="Next day" onClick={() => setDate(addDays(date, 1))} disabled={date >= today()}>›</button>
        </div>

        {isHoliday ? (
          <p className="empty-note">🎉 Holiday. No classes to mark.</p>
        ) : slots.length === 0 ? (
          <p className="empty-note">No classes on {WEEKDAYS_LONG[weekday(date)]}s in your timetable.</p>
        ) : (
          <>
            <ol className="slots">
              {slots.map((id, i) => {
                const subject = byId.get(id)
                const current = marks.get(i)
                return (
                  <li key={i} className="slot" style={{ '--c': subject?.color ?? '#888' } as React.CSSProperties}>
                    <span className="hour">{i + 1}</span>
                    <span className="slot-name">{subject?.name ?? 'Removed subject'}</span>
                    <div className="mark-buttons" role="group" aria-label={`Mark ${subject?.name}`}>
                      {MARKS.map((m) => (
                        <button
                          key={m.id}
                          className={`mark ${m.id} ${current === m.id ? 'on' : ''}`}
                          aria-pressed={current === m.id}
                          title={m.label}
                          onClick={() => mark(date, i, id, current === m.id ? null : m.id)}
                        >
                          <span className="mark-short">{m.short}</span>
                          <span className="mark-label">{m.label}</span>
                        </button>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ol>
            {unmarked > 0 && (
              <div className="row">
                <button onClick={() => markAll('present')}>Mark all {unmarked} present</button>
                <button onClick={() => markAll('absent')}>I skipped the whole day</button>
              </div>
            )}
          </>
        )}
      </section>

      {recent.length > 0 && (
        <section className="card">
          <h3>Recent marks</h3>
          <ul className="history">
            {recent.map((e) => {
              const s = byId.get(e.subjectId)
              return (
                <li key={`${e.date}-${e.slot}`}>
                  <span className="dot" style={{ background: s?.color }} />
                  <span className="h-name">{s?.name ?? 'Removed subject'}</span>
                  <span className="muted">{formatDate(e.date)} · hour {e.slot + 1}</span>
                  <span className={`chip ${e.mark}`}>{e.mark}</span>
                  <button className="link" onClick={() => mark(e.date, e.slot, e.subjectId, null)}>Undo</button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
