import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../store';
import { emptyState, todayISO } from '../store';
import { callAI } from '../ai';

type Props = {
  state: AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  email: string | null;
  onSignOut?: () => void;
};

export default function Settings({ state, setState, email, onSignOut }: Props) {
  const [pass, setPass] = useState(state.passcode);
  const [status, setStatus] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const savePass = () => {
    setState((p) => ({ ...p, passcode: pass.trim() }));
    setStatus('קוד הגישה נשמר במכשיר הזה.');
  };

  const check = async () => {
    setChecking(true);
    setStatus(null);
    const res = await callAI({
      task: 'simulator',
      system: 'עני במילה אחת בעברית.',
      messages: [{ role: 'user', content: 'בדיקת חיבור: עני במילה אחת.' }],
      maxTokens: 20,
      passcode: state.passcode,
    });
    setChecking(false);
    setStatus(
      res.ok
        ? `החיבור לשרת ה-AI פועל. תשובת בדיקה: ${res.text.trim() || '(ריקה)'}`
        : `החיבור לא פעיל: ${res.message} התרגולים ימשיכו במצב הדגמה מסומן.`,
    );
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mastery-export-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wipe = () => {
    const where = email ? 'גם בחשבון ובענן' : 'במכשיר הזה';
    if (!window.confirm(`למחוק את כל הנתונים ${where}? הפעולה אינה הפיכה. מומלץ קודם לייצא.`)) return;
    setState(emptyState);
    setPass('');
    setStatus('כל הנתונים במכשיר נמחקו.');
  };

  return (
    <section>
      <h2>הגדרות ופרטיות</h2>

      <div className="card">
        <h3>חשבון וסנכרון</h3>
        {email ? (
          <>
            <p>מחוברת כ-<strong>{email}</strong>. הנתונים מסתנכרנים לענן ונגישים מכל מכשיר.</p>
            {onSignOut && <button className="ghost" onClick={onSignOut}>התנתקות</button>}
          </>
        ) : (
          <p className="muted">מצב מקומי: הנתונים נשמרים רק במכשיר הזה. כדי לתרגל מהנייד, יש להתחבר מחשבון.</p>
        )}
      </div>

      <div className="card">
        <h3>קוד גישה לשרת ה-AI</h3>
        <p className="muted">
          אם הוגדר APP_PASSCODE בשרת, יש להזין את הקוד כאן כדי שבקשות ה-AI יתקבלו. הקוד נשמר רק במכשיר הזה.
        </p>
        <label className="label" htmlFor="pass">קוד גישה</label>
        <input id="pass" type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" />
        <div className="row">
          <button onClick={savePass}>שמירה</button>
          <button className="ghost" onClick={() => void check()} disabled={checking}>
            {checking ? 'בודקת...' : 'בדיקת חיבור לשרת AI'}
          </button>
        </div>
        {status && <div className="notice">{status}</div>}
      </div>

      <div className="card">
        <h3>מה נשמר, איפה ולמי נשלח</h3>
        <ul>
          <li>במצב מחובר: הנתונים (אבחון, תרגולים, יומן, ניתוחים) נשמרים ב-Supabase, בשורה אחת לכל משתמשת, וגישה אליהם רק דרך החשבון שלך (RLS). עותק מקומי נשמר במכשיר כמטמון ונמחק בהתנתקות.</li>
          <li>במצב מקומי: הנתונים נשמרים בדפדפן של המכשיר בלבד.</li>
          <li>בתרגול ובניתוח, הטקסט נשלח לשרת ה-Netlify של האפליקציה, ומשם למודל ה-AI של Anthropic. מפתח ה-API לא נחשף לדפדפן.</li>
          <li>לפני שליחת תוכן של מתאמנת אמיתית יש לוודא שההרשאה קיימת, ולבדוק ידנית את הטקסט. הסרה אוטומטית אינה מבטיחה הסרה מלאה.</li>
          <li>לפני שימוש בתוכן אמיתי, יש לבדוק את תנאי השימוש וההגדרות של ספק ה-API ולקבוע בהתאם.</li>
          <li>אין כאן אנליטיקה או מעקב צד שלישי.</li>
        </ul>
      </div>

      <div className="card">
        <h3>ייצוא ומחיקה</h3>
        <p className="muted">אפשר לייצא את כל הנתונים לקובץ JSON, או למחוק אותם מהמכשיר.</p>
        <div className="row">
          <button className="ghost" onClick={exportData}>ייצוא נתונים</button>
          <button className="danger" onClick={wipe}>מחיקת כל הנתונים</button>
        </div>
      </div>
    </section>
  );
}
