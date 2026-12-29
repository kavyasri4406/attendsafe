export default function Welcome({ onSetup, onDemo }: { onSetup: () => void; onDemo: () => void }) {
  return (
    <div className="welcome">
      <div className="brand">
        <img src="/favicon.svg" alt="" width={30} height={30} />
        <span>AttendSafe</span>
      </div>
      <section className="hero">
        <span className="eyebrow">For every student with a 75% rule</span>
        <h1>
          Know exactly how many
          <br />
          classes you can <em>skip</em>.
        </h1>
        <p>
          Enter your attendance and timetable once. AttendSafe tells you how many classes you can miss in each subject, warns you before you
          drop below the line, and colours your calendar with the days that are safe to skip.
        </p>
        <div className="row center">
          <button className="primary big" onClick={onSetup}>Set up my subjects</button>
          <button className="big" onClick={onDemo}>Try with sample data</button>
        </div>
        <small className="muted">🔒 Everything stays on your phone. No sign-up, no server.</small>
      </section>
      <section className="features">
        <div className="feature">
          <div className="feature-icon">🎯</div>
          <h3>Skip count per subject</h3>
          <p>"You can skip 3 more DBMS classes" or "Attend the next 5 OS classes", worked out exactly.</p>
        </div>
        <div className="feature">
          <div className="feature-icon">🗓️</div>
          <h3>Safe-day calendar</h3>
          <p>Every day until semester end is green, amber or red, based on which classes fall on it.</p>
        </div>
        <div className="feature">
          <div className="feature-icon">⚡</div>
          <h3>Mark in two taps</h3>
          <p>Today's timetable is ready. Tap present, absent or cancelled and every number updates.</p>
        </div>
      </section>
    </div>
  )
}
