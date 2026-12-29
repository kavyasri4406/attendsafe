import { useRef, useState } from 'react'
import type { State, Subject } from '../lib/attendance'
import { formatDate, WEEKDAYS } from '../lib/dates'
import { COLORS, demoState, emptyState, newId, type AppStore } from '../lib/store'

export default function Setup({ store, onDone }: { store: AppStore; onDone: () => void }) {
  const { state, setState } = store
  const [newName, setNewName] = useState('')
  const [holiday, setHoliday] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const byId = new Map(state.subjects.map((s) => [s.id, s]))

  const update = (fn: (s: State) => State) => setState(fn)

  function addSubject() {
    const name = newName.trim()
    if (!name) return
    const color = COLORS[state.subjects.length % COLORS.length]
    update((s) => ({ ...s, subjects: [...s.subjects, { id: newId(), name, color, attended: 0, total: 0 }] }))
    setNewName('')
  }

  function editSubject(id: string, patch: Partial<Subject>) {
    update((s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
  }

  function removeSubject(id: string) {
    update((s) => ({
      ...s,
      subjects: s.subjects.filter((x) => x.id !== id),
      timetable: s.timetable.map((day) => day.filter((x) => x !== id)),
      log: s.log.filter((e) => e.subjectId !== id),
    }))
  }

  function addSlot(day: number, id: string) {
    update((s) => ({ ...s, timetable: s.timetable.map((d, i) => (i === day ? [...d, id] : d)) }))
  }

  function removeSlot(day: number, idx: number) {
    update((s) => ({ ...s, timetable: s.timetable.map((d, i) => (i === day ? d.filter((_, j) => j !== idx) : d)) }))
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'attendsafe-backup.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function importData(file: File) {
    try {
      const data = JSON.parse(await file.text())
      if (!Array.isArray(data.subjects) || !Array.isArray(data.timetable)) throw new Error('bad file')
      setState({ ...emptyState(), ...data })
    } catch {
      alert('That file is not an AttendSafe backup.')
    }
  }

  const ready = state.subjects.length > 0 && state.timetable.some((d) => d.length > 0)

  return (
    <div className="setup">
      <section className="card">
        <div className="section-head">
          <div>
            <h2>1. Subjects</h2>
            <p className="muted">Enter attendance so far from your college portal. Change the required % for labs that need more.</p>
          </div>
        </div>
        {state.subjects.length > 0 && (
          <div className="table-wrap">
            <table className="subjects-table">
              <thead>
                <tr><th /><th>Subject</th><th>Attended</th><th>Held</th><th>Required %</th><th /></tr>
              </thead>
              <tbody>
                {state.subjects.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <input type="color" value={s.color} onChange={(e) => editSubject(s.id, { color: e.target.value })} aria-label={`${s.name} colour`} />
                    </td>
                    <td><input value={s.name} onChange={(e) => editSubject(s.id, { name: e.target.value })} aria-label="Subject name" /></td>
                    <td>
                      <input type="number" min={0} value={s.attended} aria-label={`${s.name} classes attended`}
                        onChange={(e) => editSubject(s.id, { attended: Math.max(0, Number(e.target.value) || 0) })} />
                    </td>
                    <td>
                      <input type="number" min={0} value={s.total} aria-label={`${s.name} classes held`}
                        onChange={(e) => editSubject(s.id, { total: Math.max(0, Number(e.target.value) || 0) })} />
                    </td>
                    <td>
                      <input type="number" min={1} max={100} placeholder={String(state.settings.required)} value={s.required ?? ''} aria-label={`${s.name} required percent`}
                        onChange={(e) => editSubject(s.id, { required: e.target.value ? Math.min(100, Math.max(1, Number(e.target.value))) : undefined })} />
                    </td>
                    <td><button className="link danger" onClick={() => confirm(`Remove ${s.name}?`) && removeSubject(s.id)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {state.subjects.some((s) => s.attended > s.total) && <p className="danger small">Attended can't be more than classes held.</p>}
        <form className="row" onSubmit={(e) => { e.preventDefault(); addSubject() }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a subject, e.g. Operating Systems" className="grow" />
          <button className="primary" disabled={!newName.trim()}>Add</button>
        </form>
      </section>

      <section className="card">
        <h2>2. Weekly timetable</h2>
        <p className="muted">Add each class hour. A subject twice on a day means two hours.</p>
        {state.subjects.length === 0 ? (
          <p className="muted">Add subjects first.</p>
        ) : (
          <div className="week">
            {[1, 2, 3, 4, 5, 6, 0].map((day) => (
              <div key={day} className="week-day">
                <h4>{WEEKDAYS[day]}</h4>
                <ol>
                  {state.timetable[day].map((id, idx) => (
                    <li key={idx} style={{ '--c': byId.get(id)?.color } as React.CSSProperties}>
                      <span>{byId.get(id)?.name ?? '?'}</span>
                      <button aria-label="Remove class" onClick={() => removeSlot(day, idx)}>×</button>
                    </li>
                  ))}
                </ol>
                <select value="" onChange={(e) => e.target.value && addSlot(day, e.target.value)} aria-label={`Add class on ${WEEKDAYS[day]}`}>
                  <option value="">+ Add</option>
                  {state.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>3. Semester</h2>
        <div className="row">
          <label>
            Required attendance %
            <input type="number" min={1} max={100} value={state.settings.required}
              onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, required: Math.min(100, Math.max(1, Number(e.target.value) || 75)) } }))} />
          </label>
          <label>
            Last day of classes
            <input type="date" value={state.settings.semesterEnd}
              onChange={(e) => e.target.value && update((s) => ({ ...s, settings: { ...s.settings, semesterEnd: e.target.value } }))} />
          </label>
        </div>
        <form className="row" onSubmit={(e) => {
          e.preventDefault()
          if (holiday && !state.settings.holidays.includes(holiday)) {
            update((s) => ({ ...s, settings: { ...s.settings, holidays: [...s.settings.holidays, holiday].sort() } }))
          }
          setHoliday('')
        }}>
          <label>
            Holidays (no classes)
            <input type="date" value={holiday} onChange={(e) => setHoliday(e.target.value)} />
          </label>
          <button disabled={!holiday}>Add holiday</button>
        </form>
        {state.settings.holidays.length > 0 && (
          <div className="chips">
            {state.settings.holidays.map((h) => (
              <button key={h} className="chip-btn" onClick={() => update((s) => ({ ...s, settings: { ...s.settings, holidays: s.settings.holidays.filter((x) => x !== h) } }))}>
                {formatDate(h, { day: 'numeric', month: 'short' })} ×
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Backup</h2>
        <p className="muted">Your data lives only in this browser. Export a backup to move it to another phone.</p>
        <div className="row">
          <button onClick={exportData} disabled={!state.subjects.length}>Export backup</button>
          <button onClick={() => fileRef.current?.click()}>Import backup</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          <button onClick={() => confirm('Replace everything with sample data?') && setState(demoState())}>Load sample data</button>
          <button className="danger-btn" onClick={() => confirm('Delete all subjects, marks and plans?') && setState(emptyState())}>Reset all</button>
        </div>
      </section>

      <div className="row end sticky-done">
        <button className="primary big" onClick={onDone} disabled={!ready}>{ready ? 'Done, show my status' : 'Add subjects and a timetable'}</button>
      </div>
    </div>
  )
}
