import { useMemo, useState } from 'react'
import { forecast } from './lib/attendance'
import { today } from './lib/dates'
import { demoState, useAppState } from './lib/store'
import Dashboard from './components/Dashboard'
import Today from './components/Today'
import Planner from './components/Planner'
import Setup from './components/Setup'
import Welcome from './components/Welcome'

type Tab = 'dashboard' | 'today' | 'planner' | 'setup'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Status', icon: '📊' },
  { id: 'today', label: 'Mark', icon: '✅' },
  { id: 'planner', label: 'Plan skips', icon: '🗓️' },
  { id: 'setup', label: 'Setup', icon: '⚙️' },
]

export default function App() {
  const store = useAppState()
  const [tab, setTab] = useState<Tab>('dashboard')
  const todayStr = today()
  const forecasts = useMemo(() => forecast(store.state, todayStr), [store.state, todayStr])

  const hasSubjects = store.state.subjects.length > 0
  if (!hasSubjects && tab !== 'setup') {
    return (
      <Welcome
        onSetup={() => setTab('setup')}
        onDemo={() => {
          store.setState(demoState())
          setTab('dashboard')
        }}
      />
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>AttendSafe</span>
        </div>
        {hasSubjects && <nav className="tabs desktop-only">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              <span aria-hidden>{t.icon}</span> {t.label}
            </button>
          ))}
        </nav>}
      </header>

      <main>
        {tab === 'dashboard' && <Dashboard store={store} forecasts={forecasts} onPlan={() => setTab('planner')} onMark={() => setTab('today')} />}
        {tab === 'today' && <Today store={store} />}
        {tab === 'planner' && <Planner store={store} forecasts={forecasts} />}
        {tab === 'setup' && <Setup store={store} onDone={() => setTab('dashboard')} />}
      </main>

      {hasSubjects && <nav className="bottom-nav mobile-only">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            <span aria-hidden className="nav-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>}
    </div>
  )
}
