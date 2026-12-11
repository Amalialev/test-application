import { useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState, JournalEntry } from '../store';
import { newId, todayISO } from '../store';
import { callAI } from '../ai';

type Props = { state: AppState; setState: Dispatch<SetStateAction<AppState>> };

export default function Reflect(props: Props) {
  const [view, setView] = useState<'analysis' | 'journal'>('analysis');
  return (
    <section>
      <h2>שיקוף ויומן</h2>
      <div className="seg">
        <button className={view === 'analysis' ? 'on' : ''} onClick={() => setView('analysis')}>חדר השיקוף</button>
        <button className={view === 'journal' ? 'on' : ''} onClick={() => setView('journal')}>יומן רפלקציה</button>
      </div>
      {view === 'analysis' ? <Analysis {...props} /> : <Journal {...props} />}
    </section>
  );
}

/* ---------------- חדר השיקוף ---------------- */

const ANALYSIS_SYSTEM = `את מנחה מקצועית שעוזרת למאמנת ללמוד מתוך שיחה אמיתית שלה, כדי לפתח את שיקול הדעת שלה. כתבי בעברית, בכותרות האלה בלבד:
1. מה נאמר במפורש (עם ציטוט מדויק מהטקסט).
2. מה אפשר לשער בזהירות שהמתאמנת חווה (כהשערה, עם סימון אי-ודאות).
3. צרכים אפשריים שעשויים להיות רלוונטיים.
4. פרשנויות חלופיות לאותה התנהגות.
5. מטרת ההתערבות של המאמנת, לפי מה שניתן להבין מהטקסט.
6. מה עבד היטב (עם ציטוט).
7. הזדמנויות לשיקוף או לבירור שהוחמצו.
8. האם ניתנה עצה לפני שהתקבלה רשות? האם המאמנת לקחה אחריות שצריכה להישאר אצל המתאמנת? האם התגובה קידמה אוטונומיה?
9. האם התגובה הייתה אמפתית אך לא ממוקדת, או ממוקדת אך לא אמפתית?
10. האם נדרש ידע נוסף או הפניה לאיש מקצוע אחר?
11. שלוש התערבויות אפשריות: (א) מכילה ומשקפת; (ב) חוקרת ומעוררת תובנה; (ג) מקדמת פעולה או אתגר. לכל אחת: מתי מתאימה, ומה החיסרון האפשרי שלה.
12. סיום: שאלה אחת שמזמינה את המאמנת לנסח בעצמה תגובה חדשה. אל תכתבי לה את התגובה.

כללים: ציטוטים רק מתוך הטקסט שסופק. אל תייחסי למתאמנת רגשות, כוונות או אבחנות שלא ניתן לבסס. אל תאבחני ואל תציעי טיפול. בסיום הזכירי בקצרה שזהו כלי תרגול ולא תחליף לסופרוויז'ן אנושי.`;

export function anonymize(text: string, names: string[]): string {
  let out = text;
  out = out.replace(/(\+972[-\s]?|0)5\d[-\s]?\d{3}[-\s]?\d{4}/g, '[טלפון]');
  out = out.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[אימייל]');
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    out = out.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '[שם]');
  }
  return out;
}

function Analysis({ state, setState }: Props) {
  const [text, setText] = useState('');
  const [names, setNames] = useState('');
  const [prepared, setPrepared] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const doAnonymize = () => {
    setPrepared(anonymize(text, names.split(',')));
    setConfirmed(false);
  };

  const run = async () => {
    setBusy(true);
    setNotice(null);
    setResult(null);
    const res = await callAI({
      task: 'analysis',
      system: ANALYSIS_SYSTEM,
      messages: [{ role: 'user', content: `השיחה לניתוח:\n\n${prepared}` }],
      maxTokens: 1500,
      passcode: state.passcode,
    });
    setBusy(false);
    if (res.ok && res.text.trim()) {
      const txt = res.text.trim();
      setResult(txt);
      setState((p) => ({
        ...p,
        analyses: [{ id: newId(), date: todayISO(), result: txt, demo: false }, ...p.analyses].slice(0, 30),
      }));
    } else {
      setNotice(`לא בוצע ניתוח: ${res.ok ? 'התשובה הייתה ריקה.' : res.message} לא מוצג ניתוח מומצא.`);
    }
  };

  return (
    <div>
      <div className="card">
        <p>
          הדביקי כאן תמלול או התכתבות. לפני שליחה ל-AI צריך להסיר פרטים מזהים ולאשר שיש לך הרשאה מתאימה לשימוש בתוכן.
        </p>
        <div className="notice">
          הסרה אוטומטית מזהה טלפונים, אימיילים ושמות שתכתבי, אבל היא <strong>אינה מבטיחה הסרה מלאה</strong>. כתובות, מקומות עבודה, שמות ילדים והקשרים אחרים עלולים להישאר. בדקי ידנית את הטקסט המוכן.
        </div>

        <label className="label" htmlFor="an-text">הטקסט המקורי</label>
        <textarea id="an-text" value={text} onChange={(e) => { setText(e.target.value); setPrepared(''); setConfirmed(false); }} />

        <label className="label" htmlFor="an-names">שמות או פרטים להחלפה ב-[שם] (מופרדים בפסיק)</label>
        <input id="an-names" type="text" value={names} onChange={(e) => setNames(e.target.value)} placeholder="לדוגמה: דנה, תל אביב" />

        <div className="row">
          <button className="ghost" onClick={doAnonymize} disabled={!text.trim()}>הכיני גרסה לבדיקה</button>
        </div>
      </div>

      {prepared && (
        <div className="card">
          <label className="label" htmlFor="an-prepared">גרסה לבדיקה ידנית (אפשר לערוך)</label>
          <textarea id="an-prepared" value={prepared} onChange={(e) => { setPrepared(e.target.value); setConfirmed(false); }} />
          <label className="row" style={{ alignItems: 'flex-start' }}>
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>בדקתי ידנית שאין פרטים מזהים, ויש לי הרשאה מתאימה לשימוש בתוכן הזה.</span>
          </label>
          <div className="row">
            <button onClick={() => void run()} disabled={!confirmed || busy || !prepared.trim()}>
              שליחה לניתוח
            </button>
          </div>
          {busy && <p className="muted">מנתחת...</p>}
        </div>
      )}

      {notice && <div className="notice">{notice}</div>}
      {result && <div className="feedback">{result}</div>}

      {state.analyses.length > 0 && (
        <div className="card">
          <h3>ניתוחים קודמים</h3>
          {state.analyses.slice(0, 5).map((a) => (
            <details key={a.id}>
              <summary>ניתוח מ-{a.date}</summary>
              <div className="feedback">{a.result}</div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- יומן רפלקציה ---------------- */

const THEMES = ['הצלה', 'הוכחת ערך', 'ציפיות גבוהות', 'אי-ודאות', 'הצבת גבולות', 'השוואה', 'זמינות יתר'];

const EMPTY_ENTRY = {
  happened: '',
  felt: '',
  wanted: '',
  tried: '',
  hard: '',
  responsibility: '',
  learnedAboutClient: '',
  learnedAboutSelf: '',
  tryNext: '',
};

const FIELDS: { key: keyof typeof EMPTY_ENTRY; label: string }[] = [
  { key: 'happened', label: 'מה קרה בשיחה?' },
  { key: 'felt', label: 'מה הרגשתי?' },
  { key: 'wanted', label: 'מה רציתי שיקרה?' },
  { key: 'tried', label: 'מה ניסיתי לקדם?' },
  { key: 'hard', label: 'מה היה לי קשה לשאת?' },
  { key: 'responsibility', label: 'מה היה באחריותי ומה לא?' },
  { key: 'learnedAboutClient', label: 'מה למדתי על המתאמנת?' },
  { key: 'learnedAboutSelf', label: 'מה למדתי על עצמי?' },
  { key: 'tryNext', label: 'מה הייתי רוצה לנסות אחרת?' },
];

function Journal({ state, setState }: Props) {
  const [form, setForm] = useState(EMPTY_ENTRY);
  const [themes, setThemes] = useState<string[]>([]);

  const save = () => {
    const entry: JournalEntry = { id: newId(), date: todayISO(), themes, ...form };
    setState((p) => ({ ...p, journal: [entry, ...p.journal] }));
    setForm(EMPTY_ENTRY);
    setThemes([]);
  };

  const recurring = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of state.journal) for (const t of e.themes) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
  }, [state.journal]);

  return (
    <div>
      <div className="card">
        <p className="muted">תעדי לאחר שיחה. הרשומה נשמרת רק במכשיר הזה.</p>
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label className="label" htmlFor={`j-${f.key}`}>{f.label}</label>
            <textarea
              id={`j-${f.key}`}
              value={form[f.key]}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
          </div>
        ))}
        <span className="label">נושאים שעלו (אופציונלי)</span>
        <div className="seg">
          {THEMES.map((t) => (
            <button
              key={t}
              className={themes.includes(t) ? 'on' : ''}
              onClick={() => setThemes(themes.includes(t) ? themes.filter((x) => x !== t) : [...themes, t])}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="row">
          <button onClick={save} disabled={!Object.values(form).some((v) => v.trim())}>שמירת רשומה</button>
        </div>
      </div>

      {recurring.length > 0 && (
        <div className="card">
          <h3>נושאים שחזרו</h3>
          <p className="muted">זו הזמנה להתבוננות, לא מסקנה על אישיות.</p>
          <ul>
            {recurring.map(([t, n]) => (
              <li key={t}>{t}: הופיע ב-{n} רשומות</li>
            ))}
          </ul>
        </div>
      )}

      {state.journal.map((e) => (
        <details key={e.id} className="card">
          <summary>{e.date}{e.themes.length ? ` · ${e.themes.join(', ')}` : ''}</summary>
          <dl className="kv" style={{ marginTop: 8 }}>
            {FIELDS.filter((f) => e[f.key].trim()).map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>{e[f.key]}</dd>
              </div>
            ))}
          </dl>
        </details>
      ))}
    </div>
  );
}
