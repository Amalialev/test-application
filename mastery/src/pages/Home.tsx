import type { AppState } from '../store';
import type { Tab } from '../App';
import { SCENARIOS, UNITS } from '../content';

type Props = { state: AppState; go: (t: Tab) => void };

const QUICK_QUESTIONS = [
  'מה הרגשתי היום, ומה הייתי צריכה באותו רגע?',
  'איפה היום בחרתי בעצמי, גם בקטן?',
  'איזה שיקוף אחד הייתי רוצה לתרגל השבוע?',
  'איזו הנחה שלי על מתאמנת נבדקה היום?',
];

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

export default function Home({ state, go }: Props) {
  const now = new Date();
  const doy = dayOfYear(now);
  const week = Math.floor(doy / 7);

  const dailyScenario = SCENARIOS[doy % SCENARIOS.length];
  const weeklyUnit = UNITS[week % UNITS.length];
  const quick = QUICK_QUESTIONS[doy % QUICK_QUESTIONS.length];
  const lastInsight = state.journal.find((e) => e.learnedAboutSelf.trim())?.learnedAboutSelf;
  const revisit = state.sessions.slice(0, 3);
  const a = state.diagnostic?.assessments ?? null;
  const evaluable = a ? a.filter((x) => x.level !== null).length : 0;
  const answeredSituations = state.diagnostic?.answers.length ?? 0;

  return (
    <section>
      <h2>שלום עמליה</h2>
      <p className="muted">
        כאן מתחיל היום שלך במרחב האימון. אין כאן ציון ואין כאן רצף שצריך לשמור. אפשר לבחור מה מתאים לך היום.
      </p>

      <div className="card">
        <h3>התרגול היומי (10 דקות)</h3>
        <p><strong>{dailyScenario.title}</strong> · {dailyScenario.format}</p>
        <p className="muted">מיומנויות: {dailyScenario.focus.join(' · ')}</p>
        <div className="row">
          <button onClick={() => go('practice')}>להתחיל תרגול</button>
        </div>
      </div>

      <div className="card">
        <h3>אפשרות של 3 דקות ליום עמוס</h3>
        <p>{quick}</p>
        <div className="row">
          <button className="ghost" onClick={() => go('reflect')}>לכתוב ביומן</button>
        </div>
      </div>

      <div className="card">
        <h3>המיומנות של השבוע</h3>
        <p><strong>{weeklyUnit.title}</strong></p>
        <p className="muted">{weeklyUnit.idea}</p>
        <div className="row">
          <button className="ghost" onClick={() => go('learn')}>לקרוא את היחידה ולתרגל</button>
        </div>
      </div>

      <div className="card">
        <h3>מפת המיומנויות</h3>
        {!state.diagnostic && <p>עדיין לא בוצע אבחון ראשוני. הוא מבוסס על תגובות כתובות לתשע סיטואציות.</p>}
        {state.diagnostic && !a && (
          <p>האבחון נשמר ({answeredSituations} תגובות) אבל טרם הוערך.</p>
        )}
        {a && <p>במפה יש {evaluable} מיומנויות עם הערכה ראשונית מתוך {a.length}. זה כלי פנימי להתפתחות, לא ציון.</p>}
        <div className="row">
          <button className="ghost" onClick={() => go('learn')}>לצפות במפה</button>
          {!state.diagnostic && <button className="ghost" onClick={() => go('practice')}>להתחיל אבחון</button>}
        </div>
      </div>

      <div className="card">
        <h3>תובנה אחרונה</h3>
        <p>{lastInsight ? lastInsight : 'עדיין אין תובנה שנשמרה ביומן. אפשר להוסיף אחת אחרי השיחה הבאה.'}</p>
        <div className="row">
          <button className="ghost" onClick={() => go('reflect')}>יומן רפלקציה</button>
        </div>
      </div>

      {revisit.length > 0 && (
        <div className="card">
          <h3>תרגולים שכדאי לחזור אליהם</h3>
          <ul>
            {revisit.map((s) => {
              const sc = SCENARIOS.find((x) => x.id === s.scenarioId);
              return <li key={s.id}>{sc?.title ?? 'תרגול'} <span className="muted">({s.date})</span></li>;
            })}
          </ul>
          <div className="row">
            <button className="ghost" onClick={() => go('practice')}>לחזור לתרגול</button>
          </div>
        </div>
      )}

      <div className="card">
        <h3>כלים מהירים</h3>
        <div className="row">
          <button className="ghost" onClick={() => go('reflect')}>ניתוח שיחה</button>
          <button className="ghost" onClick={() => go('practice')}>סימולטור</button>
          <button className="ghost" onClick={() => go('learn')}>יחידות ידע</button>
        </div>
        <p className="muted">
          התייעצות על מקרה, מעבדת אסופה וסופרוויז'ן מדומה עדיין לא נבנו בגרסה הזו.
        </p>
      </div>
    </section>
  );
}
