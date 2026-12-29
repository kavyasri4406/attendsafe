import type { SubjectForecast } from '../lib/attendance'
import { percent } from '../lib/attendance'
import { formatDate } from '../lib/dates'
import type { AppStore } from '../lib/store'
import Ring from './Ring'

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function statusOf(f: SubjectForecast): 'safe' | 'edge' | 'danger' {
  if (f.current < f.required) return 'danger'
  if (f.canSkipNow === 0 || f.budgetAfterPlan <= 0) return 'edge'
  return 'safe'
}

export default function Dashboard({ store, forecasts, onPlan, onMark }: { store: AppStore; forecasts: SubjectForecast[]; onPlan: () => void; onMark: () => void }) {
  const { subjects, settings, plannedSkips } = store.state
  const attended = subjects.reduce((n, s) => n + s.attended, 0)
  const total = subjects.reduce((n, s) => n + s.total, 0)
  const overall = percent(attended, total)
  const danger = forecasts.filter((f) => statusOf(f) === 'danger')
  const edge = forecasts.filter((f) => statusOf(f) === 'edge')
  const doomed = forecasts.filter((f) => f.budget < 0)

  const headline =
    danger.length > 0
      ? `${plural(danger.length, 'subject')} below the line`
      : edge.length > 0
        ? `Safe, but ${plural(edge.length, 'subject')} on the edge`
        : 'You are safe in every subject'
  const tone = danger.length ? 'danger' : edge.length ? 'edge' : 'safe'

  return (
    <div className="dashboard">
      <section className={`summary card tone-${tone}`}>
        <Ring value={overall} required={settings.required} size={96} stroke={10} />
        <div className="summary-text">
          <span className="label">Overall attendance</span>
          <h2>{headline}</h2>
          <p className="muted">
            {attended}/{total} classes · semester ends {formatDate(settings.semesterEnd, { day: 'numeric', month: 'short', year: 'numeric' })}
            {plannedSkips.length > 0 && ` · ${plural(plannedSkips.length, 'planned skip day')}`}
          </p>
        </div>
        <div className="summary-actions">
          <button className="primary" onClick={onMark}>Mark today</button>
          <button onClick={onPlan}>Plan a skip</button>
        </div>
      </section>

      {doomed.length > 0 && (
        <div className="alert">
          ⚠️ Even if you attend every remaining class, {doomed.map((f) => f.subject.name).join(', ')} will end below the required percentage.
          Talk to your faculty advisor early about condonation.
        </div>
      )}

      <section className="subject-grid">
        {forecasts.map((f) => {
          const st = statusOf(f)
          return (
            <article key={f.subject.id} className={`subject card st-${st}`} style={{ '--c': f.subject.color } as React.CSSProperties}>
              <header>
                <span className="dot" />
                <h3>{f.subject.name}</h3>
                <span className="req">{f.required}% needed</span>
              </header>
              <div className="subject-body">
                <Ring value={f.current} required={f.required} size={78} stroke={8} />
                <div className="verdict">
                  {st === 'danger' ? (
                    <>
                      <strong className="big-num danger">{Number.isFinite(f.mustAttend) ? f.mustAttend : '∞'}</strong>
                      <span>classes in a row to attend to get back to {f.required}%</span>
                    </>
                  ) : (
                    <>
                      <strong className={`big-num ${st}`}>{f.canSkipNow}</strong>
                      <span>{f.canSkipNow === 1 ? 'class' : 'classes'} you can skip right now</span>
                    </>
                  )}
                </div>
              </div>
              <dl className="facts">
                <div>
                  <dt>Attended</dt>
                  <dd>{f.subject.attended}/{f.subject.total}</dd>
                </div>
                <div>
                  <dt>Left this sem</dt>
                  <dd>{f.remaining}</dd>
                </div>
                <div>
                  <dt>Can still miss</dt>
                  <dd className={f.budgetAfterPlan < 0 ? 'danger' : ''}>{Math.max(f.budgetAfterPlan, 0)}</dd>
                </div>
                <div>
                  <dt>{f.plannedMisses ? 'Final with plan' : 'Best final'}</dt>
                  <dd>{(f.plannedMisses ? f.finalIfPlan : f.bestFinal).toFixed(1)}%</dd>
                </div>
              </dl>
              {f.plannedMisses > 0 && (
                <p className={`plan-note ${f.budgetAfterPlan < 0 ? 'danger' : ''}`}>
                  Your planned skips miss {plural(f.plannedMisses, 'class')} here
                  {f.budgetAfterPlan < 0 ? `, ${plural(-f.budgetAfterPlan, 'class')} too many.` : '.'}
                </p>
              )}
            </article>
          )
        })}
      </section>
    </div>
  )
}
