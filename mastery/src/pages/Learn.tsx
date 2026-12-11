import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../store';
import { ALL_SOURCES_NOTE, LEVEL_LABELS, UNITS } from '../content';

type Props = { state: AppState; setState: Dispatch<SetStateAction<AppState>> };

export default function Learn({ state, setState }: Props) {
  const [view, setView] = useState<'units' | 'skills'>('units');
  return (
    <section>
      <h2>לימוד ומיומנויות</h2>
      <div className="seg">
        <button className={view === 'units' ? 'on' : ''} onClick={() => setView('units')}>יחידות ידע</button>
        <button className={view === 'skills' ? 'on' : ''} onClick={() => setView('skills')}>מפת מיומנויות</button>
      </div>
      {view === 'units' ? <Units state={state} setState={setState} /> : <SkillMap state={state} />}
    </section>
  );
}

function Units({ state, setState }: Props) {
  const toggle = (id: string) =>
    setState((p) => ({
      ...p,
      completedUnits: p.completedUnits.includes(id)
        ? p.completedUnits.filter((x) => x !== id)
        : [...p.completedUnits, id],
    }));

  return (
    <div>
      <div className="notice">{ALL_SOURCES_NOTE}</div>
      <p className="muted">
        כל יחידה מבחינה בין מה שמבוסס מחקר, מודל תיאורטי וכלי פרקטי. אין להציג אותן כאילו יש להן אותה רמת ביסוס.
      </p>
      {UNITS.map((u) => {
        const done = state.completedUnits.includes(u.id);
        return (
          <details key={u.id} className="card">
            <summary>
              {u.title} <span className="muted">· שבוע {u.week}</span>
            </summary>
            <span className="tag">{u.evidence}</span>
            <dl className="kv" style={{ marginTop: 8 }}>
              <dt>הרעיון המרכזי</dt><dd>{u.idea}</dd>
              <dt>הסבר</dt><dd>{u.explanation}</dd>
              <dt>דוגמה מעולם האימון</dt><dd>{u.coachExample}</dd>
              <dt>התערבות פחות מועילה</dt><dd>{u.lessHelpful}</dd>
              <dt>תרגול</dt><dd>{u.practice}</dd>
              <dt>מקורות (לאימות לפני שימוש מקצועי)</dt>
              <dd>
                <ul>{u.sources.map((s) => <li key={s}>{s}</li>)}</ul>
              </dd>
            </dl>
            <div className="row">
              <button className={done ? 'ghost' : ''} onClick={() => toggle(u.id)}>
                {done ? 'סימון כלא נלמד' : 'סימון כנלמד'}
              </button>
            </div>
          </details>
        );
      })}
    </div>
  );
}

function SkillMap({ state }: { state: AppState }) {
  const d = state.diagnostic;
  if (!d) {
    return (
      <div className="card">
        <p>עדיין לא בוצע אבחון. אפשר להתחיל בלשונית "אבחון ראשוני" בתרגול.</p>
      </div>
    );
  }
  if (!d.assessments) {
    return (
      <div className="card">
        <p>האבחון נשמר אבל לא הוערך עדיין. אפשר להפעיל הערכה מחדש בלשונית התרגול.</p>
      </div>
    );
  }
  const evaluable = d.assessments.filter((a) => a.level !== null).length;
  return (
    <div>
      <div className="notice">
        זהו כלי התפתחותי פנימי ולא מדד מקצועי מתוקף. בלי מספיק ראיות לא נותן ציון.
        מיומנויות שסומנו "לא ניתן להעריך עדיין" דורשות תרגול נוסף לפני הערכה.
      </div>
      <p className="muted">מיומנויות עם הערכה: {evaluable} מתוך {d.assessments.length}. תאריך אבחון: {d.date}</p>
      {d.assessments.map((a) => (
        <div className="card" key={a.skill}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>{a.skill}</h3>
            {a.level === null ? (
              <span className="level na">לא ניתן להעריך עדיין</span>
            ) : (
              <span className="level" title={LEVEL_LABELS[a.level]}>{a.level}</span>
            )}
          </div>
          {a.level !== null && <p className="muted">{LEVEL_LABELS[a.level]}</p>}
          <dl className="kv">
            {a.evidence && (<><dt>על מה ההערכה</dt><dd>{a.evidence}</dd></>)}
            {a.works && (<><dt>מה כבר עובד</dt><dd>{a.works}</dd></>)}
            {a.practice && (<><dt>מה דורש תרגול</dt><dd>{a.practice}</dd></>)}
          </dl>
        </div>
      ))}
    </div>
  );
}
