import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState, ChatMsg, SessionRecord, SkillAssessment } from '../store';
import { newId, todayISO } from '../store';
import { callAI, DEMO_NOTE } from '../ai';
import {
  DEMO_CLIENT_REPLIES,
  DIAGNOSTIC_SITUATIONS,
  LEVEL_LABELS,
  RUBRIC,
  SCENARIOS,
  type Scenario,
} from '../content';

type Props = { state: AppState; setState: Dispatch<SetStateAction<AppState>> };

export default function Practice({ state, setState }: Props) {
  const [view, setView] = useState<'sim' | 'diag'>('sim');
  return (
    <section>
      <h2>תרגול</h2>
      <p className="muted">סימולציות עם מתאמנות מדומות, ואבחון ראשוני שמזהה מאיפה להתחיל.</p>
      <div className="seg">
        <button className={view === 'sim' ? 'on' : ''} onClick={() => setView('sim')}>
          סימולטור מתאמנות
        </button>
        <button className={view === 'diag' ? 'on' : ''} onClick={() => setView('diag')}>
          אבחון ראשוני
        </button>
      </div>
      {view === 'sim' ? <Simulator state={state} setState={setState} /> : <Diagnostic state={state} setState={setState} />}
    </section>
  );
}

/* ---------------- אבחון ---------------- */

const EVAL_SYSTEM = `את מעריכה מיומנויות אימון מנטאלי לצורך פיתוח אישי בלבד. זו אינה הערכה מקצועית רשמית ואינה אבחון אישיותי.
להלן תשע סיטואציות והתגובות הכתובות של המאמנת. עבור כל אחת מ-18 המיומנויות במחוון, החזירי JSON בלבד (ללא טקסט נוסף) במבנה:
{"items":[{"skill":"<שם המיומנות בדיוק כפי שברשימה>","level":<מספר 1-5 או null>,"notEvaluable":<true או false>,"evidence":"<ציטוט מדויק מתוך התגובות, או הסבר קצר למה אין ראיות>","works":"<מה כבר עובד>","practice":"<מה דורש תרגול>"}]}
רמות: 1 = מזהה את המיומנות; 2 = מיישמת עם הכוונה; 3 = מיישמת באופן עצמאי; 4 = מתאימה למצבים שונים; 5 = משלבת באופן גמיש במצבים מורכבים.
כללים: אם אין מספיק ראיות למיומנות מסוימת, סמני notEvaluable true ו-level null. אל תמציאי ציונים. ציטוטים רק מתוך התגובות.
המיומנויות: ${RUBRIC.join(' | ')}`;

type RawItem = Partial<{
  skill: string;
  level: number | null;
  notEvaluable: boolean;
  evidence: string;
  works: string;
  practice: string;
}>;

export function parseAssessments(text: string): SkillAssessment[] | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1)) as { items?: RawItem[] };
    if (!Array.isArray(data.items)) return null;
    return RUBRIC.map((skill) => {
      const it: RawItem = data.items?.find((x) => x?.skill === skill) ?? {};
      const notEvaluable = Boolean(it.notEvaluable) || typeof it.level !== 'number';
      const lvl = typeof it.level === 'number' ? Math.min(5, Math.max(1, Math.round(it.level))) : null;
      return {
        skill,
        level: notEvaluable ? null : lvl,
        notEvaluable,
        evidence: String(it.evidence ?? ''),
        works: String(it.works ?? ''),
        practice: String(it.practice ?? ''),
      };
    });
  } catch {
    return null;
  }
}

function Diagnostic({ state, setState }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const done = state.diagnostic;

  const evaluate = async (list: string[]) => {
    setBusy(true);
    setMsg('שולחת להערכה...');
    const content = DIAGNOSTIC_SITUATIONS.map(
      (s, i) => `סיטואציה ${i + 1}: ${s.message}\nתגובת המאמנת: ${list[i]}`,
    ).join('\n\n');
    const res = await callAI({
      task: 'diagnostic-eval',
      system: EVAL_SYSTEM,
      messages: [{ role: 'user', content }],
      maxTokens: 1500,
      passcode: state.passcode,
    });
    setBusy(false);
    const date = todayISO();
    if (res.ok) {
      const parsed = parseAssessments(res.text);
      setState((p) => ({
        ...p,
        diagnostic: {
          date,
          answers: list,
          assessments: parsed,
          demo: false,
          rawEvaluation: parsed ? undefined : res.text,
        },
      }));
      setMsg(parsed ? null : 'ההערכה התקבלה אך לא נקראה כמבנה תקין. הטקסט המלא מוצג למטה.');
    } else {
      setState((p) => ({
        ...p,
        diagnostic: { date, answers: list, assessments: null, demo: true },
      }));
      setMsg(`לא בוצעה הערכה: ${res.message} התשובות נשמרו, ואפשר להעריך אותן מחדש כשהחיבור יפעל. לא מוצגים ציונים מומצאים.`);
    }
  };

  const next = () => {
    const text = draft.trim();
    if (!text) return;
    const list = [...answers, text];
    setDraft('');
    if (step + 1 < DIAGNOSTIC_SITUATIONS.length) {
      setAnswers(list);
      setStep(step + 1);
      return;
    }
    setAnswers(list);
    void evaluate(list);
  };

  const restart = () => {
    if (!window.confirm('לאפס את האבחון הקודם? התשובות הישנות יימחקו.')) return;
    setState((p) => ({ ...p, diagnostic: null }));
    setStep(0);
    setAnswers([]);
    setMsg(null);
  };

  if (done) {
    return (
      <div>
        <div className="card">
          <p className="muted">
            אבחון מתאריך {done.date}. זהו כלי התפתחותי פנימי, לא מדד מקצועי ולא תעודת הסמכה.
          </p>
          {done.demo && !done.assessments && (
            <div className="notice">האבחון נשמר בלי הערכה. הפעלי שוב את ההערכה כשמחובר שרת ה-AI.</div>
          )}
          {msg && <div className="notice">{msg}</div>}
          <div className="row">
            {!done.assessments && (
              <button onClick={() => void evaluate(done.answers)} disabled={busy}>
                הערכה מחדש
              </button>
            )}
            <button className="ghost" onClick={restart} disabled={busy}>
              אבחון חדש
            </button>
          </div>
        </div>

        {done.rawEvaluation && <div className="feedback">{done.rawEvaluation}</div>}

        {done.assessments &&
          done.assessments.map((a) => (
            <div className="card" key={a.skill}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3>{a.skill}</h3>
                {a.notEvaluable || a.level === null ? (
                  <span className="level na">לא ניתן להעריך עדיין</span>
                ) : (
                  <span className="level" title={LEVEL_LABELS[a.level]}>
                    {a.level}
                  </span>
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

  const situation = DIAGNOSTIC_SITUATIONS[step];
  return (
    <div className="card">
      <p className="muted">
        שאלה {step + 1} מתוך {DIAGNOSTIC_SITUATIONS.length}. קראי את מה שהמתאמנת כתבה, וכתבי את התגובה שלך כפי שהייתי מגיבה לאדם אמיתי.
      </p>
      <div className="bubble them" style={{ maxWidth: '100%' }}>
        <span className="who">מתאמנת</span>
        {situation.message}
      </div>
      <label className="label" htmlFor="diag-answer">התגובה שלך</label>
      <textarea
        id="diag-answer"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        disabled={busy}
        placeholder="כתבי כאילו את עונה בוואטסאפ, בלשון שלך."
      />
      <div className="row">
        <button onClick={next} disabled={!draft.trim() || busy}>
          {step + 1 < DIAGNOSTIC_SITUATIONS.length ? 'הבא' : 'סיום ושליחה להערכה'}
        </button>
      </div>
      {msg && <div className="notice">{msg}</div>}
    </div>
  );
}

/* ---------------- סימולטור ---------------- */

const SIM_SYSTEM = (sc: Scenario) => `אתה משחק את דמות המתאמנת בתרגול של מאמנת מנטאלית. כתוב רק בעברית, בסגנון הודעות קצרות וטבעיות (בדרך כלל משפט עד שלושה).
אל תצא מהדמות, אל תתן משוב למאמנת ואל תכתוב הערכות מקצועיות.
אל תחשוף את כל המידע בבת אחת: חשפי פרטים רק כשנשאלת או כשנוצר אמון.
אם המאמנת מציעה משהו שלא מתאים לדמות, הגיבי כפי שאדם אמיתי היה מגיב, כולל חוסר הסכמה או ספק.
אם מופיע סיכון בטיחותי ממשי, הגיבי כאדם במצוקה והציעי ללכת לעזרה מתאימה, בלי לתאר פרטים של פגיעה.

מידע סודי על הדמות (אל תצטטי אותו ואל תגלי אותו ישירות): ${sc.profile}`;

const HINT_SYSTEM = `את מנטורית שנותנת רמז קצר אחד בלבד (עד שני משפטים) למאמנת שמתרגלת, בעברית.
אל תכתבי עבורה את התגובה, ואל תשתמשי בשאלה מובילה. התייחסי למה שנאמר בשיחה עד עכשיו.`;

const FEEDBACK_SYSTEM = (sc: Scenario) => `את מנחה תרגול למאמנות מנטאליות, בעברית. תני משוב מדויק, ענייני ומכבד, לפי המבנה הבא בלבד, עם כותרות קצרות:
1. מה עשית היטב: התנהגויות ספציפיות עם ציטוט מדויק מתוך התמלול.
2. מה פספסת: מידע, צורך או הזדמנות שלא קיבלו מענה.
3. נקודת עיוורון אפשרית: השערה מנומקת, לא קביעה על האישיות.
4. השפעה אפשרית על המתאמנת: תוך הכרה באי-ודאות.
5. התערבות חלופית: ניסוח אפשרי אחד והרציונל שלו.
6. שאלת רפלקציה אחת שמזמינה להתבונן בשיקול הדעת.
7. ניסיון נוסף: משפט פתיחה שאפשר לנסות שוב.
8. עיקרון אחד לקחת לשטח.
כללים: בלי שבחים כלליים. ציטוטים רק מתוך התמלול. אל תייחסי למתאמנת רגשות או כוונות שלא ניתן לבסס. עד 300 מילים. בלי ציון מספרי.
מידע על הדמות שהוסתר במהלך השיחה (לשימוש במשוב בלבד): ${sc.profile}`;

const SELF_CHECK = [
  'האם שאלתי שאלה לפני שנתתי עצה?',
  'האם שיקפתי את מה שנאמר לפני שהצעתי כיוון?',
  'האם השארתי את ההחלטה אצל המתאמנת?',
  'האם בדקתי אם הפעולה הקטנה מספיק קטנה?',
  'האם ציינתי מתי נכון להפנות לאיש מקצוע אחר?',
];

function Simulator({ state, setState }: Props) {
  const [mode, setMode] = useState<'guided' | 'full'>('guided');
  const [minutes, setMinutes] = useState(10);
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = state.sessions.find((s) => s.id === activeId) ?? null;

  const start = (sc: Scenario) => {
    const rec: SessionRecord = {
      id: newId(),
      scenarioId: sc.id,
      date: todayISO(),
      mode,
      messages: [{ role: 'assistant', content: sc.opening }],
      demo: false,
    };
    setState((p) => ({ ...p, sessions: [rec, ...p.sessions] }));
    setActiveId(rec.id);
  };

  if (active) {
    return (
      <SessionView
        key={active.id}
        session={active}
        state={state}
        setState={setState}
        minutes={minutes}
        onExit={() => setActiveId(null)}
        onRetry={(scenarioId) => {
          const sc = SCENARIOS.find((x) => x.id === scenarioId);
          if (sc) start(sc);
        }}
      />
    );
  }

  return (
    <div>
      <div className="card">
        <span className="label">מצב תרגול</span>
        <div className="seg">
          <button className={mode === 'guided' ? 'on' : ''} onClick={() => setMode('guided')}>מודרך (אפשר רמזים)</button>
          <button className={mode === 'full' ? 'on' : ''} onClick={() => setMode('full')}>מלא (בלי רמזים)</button>
        </div>
        <span className="label">משך מוצע</span>
        <div className="seg">
          {[5, 10, 20, 45].map((m) => (
            <button key={m} className={minutes === m ? 'on' : ''} onClick={() => setMinutes(m)}>{m} דקות</button>
          ))}
        </div>
        <p className="muted">במצב מלא המשוב מגיע רק בסיום. בכל מצב אפשר לבקש משוב בסוף השיחה.</p>
      </div>

      <div className="grid">
        {SCENARIOS.map((sc) => (
          <button key={sc.id} className="card scen" onClick={() => start(sc)}>
            <span className="tag">{sc.format}</span>
            <h3>{sc.title}</h3>
            <p className="muted">מיומנויות: {sc.focus.join(' · ')}</p>
          </button>
        ))}
      </div>

      {state.sessions.length > 0 && (
        <div className="card">
          <h3>תרגולים אחרונים</h3>
          <ul>
            {state.sessions.slice(0, 5).map((s) => {
              const sc = SCENARIOS.find((x) => x.id === s.scenarioId);
              return (
                <li key={s.id}>
                  <button className="link" onClick={() => setActiveId(s.id)}>
                    {sc?.title ?? 'תרגול'}
                  </button>{' '}
                  <span className="muted">({s.date}{s.feedback ? ', עם משוב' : ''})</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function SessionView({
  session,
  state,
  setState,
  minutes,
  onExit,
  onRetry,
}: {
  session: SessionRecord;
  state: AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  minutes: number;
  onExit: () => void;
  onRetry: (scenarioId: string) => void;
}) {
  const scenario = SCENARIOS.find((s) => s.id === session.scenarioId);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSelfCheck, setShowSelfCheck] = useState(false);

  if (!scenario) {
    return (
      <div className="card">
        <p>התרחיש של התרגול הזה אינו זמין עוד.</p>
        <button onClick={onExit}>חזרה לרשימה</button>
      </div>
    );
  }

  const patch = (fn: (s: SessionRecord) => SessionRecord) =>
    setState((p) => ({ ...p, sessions: p.sessions.map((s) => (s.id === session.id ? fn(s) : s)) }));

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const history: ChatMsg[] = [...session.messages, { role: 'user', content: text }];
    setInput('');
    setBusy(true);
    setHint(null);
    setNotice(null);
    patch((s) => ({ ...s, messages: history }));

    const res = await callAI({
      task: 'simulator',
      system: SIM_SYSTEM(scenario),
      messages: history,
      maxTokens: 300,
      passcode: state.passcode,
    });

    let reply: string;
    let demo = false;
    if (res.ok && res.text.trim()) {
      reply = res.text.trim();
    } else {
      demo = true;
      const n = session.messages.filter((m) => m.role === 'assistant').length;
      reply = DEMO_CLIENT_REPLIES[n % DEMO_CLIENT_REPLIES.length];
      setNotice(`${DEMO_NOTE} ${res.ok ? '' : res.message}`);
    }
    patch((s) => ({ ...s, messages: [...history, { role: 'assistant', content: reply }], demo: s.demo || demo }));
    setBusy(false);
  };

  const askHint = async () => {
    setBusy(true);
    setNotice(null);
    const res = await callAI({
      task: 'hint',
      system: HINT_SYSTEM,
      messages: [
        ...session.messages,
        { role: 'user', content: '[בקשת רמז מהמאמנת: תני רמז אחד קצר בלבד, בלי לכתוב עבורה את התגובה]' },
      ],
      maxTokens: 200,
      passcode: state.passcode,
    });
    setBusy(false);
    if (res.ok) {
      setHint(res.text.trim());
    } else {
      setHint(`${DEMO_NOTE} רמז לדוגמה: שאלי שאלה פתוחה שמתמקדת במה שהמתאמנת חוותה, לפני שאת מציעה פעולה.`);
    }
  };

  const askFeedback = async () => {
    const transcript = session.messages
      .map((m) => `${m.role === 'user' ? 'מאמנת' : 'מתאמנת (מדומה)'}: ${m.content}`)
      .join('\n');
    setBusy(true);
    setNotice(null);
    const res = await callAI({
      task: 'feedback',
      system: FEEDBACK_SYSTEM(scenario),
      messages: [{ role: 'user', content: `תמלול השיחה:\n${transcript}\n\nכתבי משוב לפי המבנה.` }],
      maxTokens: 1200,
      passcode: state.passcode,
    });
    setBusy(false);
    if (res.ok && res.text.trim()) {
      patch((s) => ({ ...s, feedback: res.text.trim() }));
    } else {
      setNotice(`לא התקבל משוב: ${res.ok ? 'התשובה הייתה ריקה.' : res.message} לא מוצג משוב מומצא. אפשר לענות על שאלות הבדיקה העצמית.`);
      setShowSelfCheck(true);
    }
  };

  const userTurns = session.messages.filter((m) => m.role === 'user').length;

  return (
    <div className="card">
      <button className="link" onClick={onExit}>חזרה לרשימה</button>
      <h3>{scenario.title}</h3>
      <p className="muted">
        {scenario.format} · משך מוצע: {minutes} דקות · {session.mode === 'guided' ? 'מודרך' : 'מלא'}
      </p>
      {session.demo && (
        <div className="notice">{DEMO_NOTE} חלק מהתגובות בשיחה הזו הן הדגמה ולא תגובה של מודל.</div>
      )}
      {notice && <div className="notice">{notice}</div>}

      <div className="chat">
        {session.messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role === 'user' ? 'me' : 'them'}`}>
            <span className="who">{m.role === 'user' ? 'את' : 'מתאמנת (מדומה)'}</span>
            {m.content}
          </div>
        ))}
      </div>

      {hint && <div className="hint"><strong>רמז: </strong>{hint}</div>}

      {!session.feedback && (
        <>
          <label className="label" htmlFor="sim-input">התגובה שלך</label>
          <textarea
            id="sim-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            placeholder="כתבי את התגובה כמו שהיית שולחת בוואטסאפ."
          />
          <div className="row">
            <button onClick={() => void send()} disabled={busy || !input.trim()}>שליחה</button>
            {session.mode === 'guided' && (
              <button className="ghost" onClick={() => void askHint()} disabled={busy}>רמז</button>
            )}
            <button className="ghost" onClick={() => void askFeedback()} disabled={busy || userTurns < 2}>
              סיום וקבלת משוב
            </button>
          </div>
          {userTurns < 2 && <p className="muted">משוב נפתח אחרי לפחות שתי תגובות שלך.</p>}
        </>
      )}

      {busy && <p className="muted">ממתינה לתגובה...</p>}

      {showSelfCheck && !session.feedback && (
        <div className="feedback">
          <strong>שאלות לבדיקה עצמית:</strong>
          <ul>{SELF_CHECK.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
      )}

      {session.feedback && (
        <>
          <h3 style={{ marginTop: 16 }}>משוב</h3>
          <div className="feedback">{session.feedback}</div>
          <div className="row">
            <button onClick={() => onRetry(scenario.id)}>נסי שוב את אותו מצב</button>
            <button className="ghost" onClick={onExit}>לרשימת התרחישים</button>
          </div>
        </>
      )}
    </div>
  );
}
