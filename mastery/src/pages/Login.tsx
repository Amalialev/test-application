import { useState } from 'react';
import { supabase } from '../cloud';

type Props = { onLocal: () => void };

const ERRORS: Record<string, string> = {
  'Invalid login credentials': 'המייל או הסיסמה שגויים.',
  'User already registered': 'יש כבר חשבון עם המייל הזה. אפשר להתחבר.',
  'Email not confirmed': 'צריך לאשר את המייל לפני הכניסה. בדקי את תיבת הדואר.',
};

export default function Login({ onLocal }: Props) {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    if (!supabase) return;
    setMsg(null);
    if (mode === 'up' && password.length < 8) {
      setMsg('הסיסמה חייבת להכיל לפחות 8 תווים.');
      return;
    }
    setBusy(true);
    const res =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
    setBusy(false);
    if (res.error) {
      setMsg(ERRORS[res.error.message] ?? res.error.message);
      return;
    }
    if (mode === 'up' && !res.data.session) {
      setMsg('נשלח אליך מייל לאישור. אחרי האישור אפשר להתחבר.');
    }
  };

  return (
    <section>
      <h2>כניסה ל-MASTERY</h2>
      <p className="muted">
        הנתונים שלך נשמרים בשרת של Supabase (אזור ap-south-1) וגישה אליהם רק דרך החשבון שלך. כל מה שתרגלת יהיה זמין גם מהנייד.
      </p>

      <div className="card">
        <div className="seg">
          <button className={mode === 'in' ? 'on' : ''} onClick={() => setMode('in')}>כניסה</button>
          <button className={mode === 'up' ? 'on' : ''} onClick={() => setMode('up')}>הרשמה</button>
        </div>

        <label className="label" htmlFor="login-email">מייל</label>
        <input id="login-email" type="text" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />

        <label className="label" htmlFor="login-pass">סיסמה</label>
        <input id="login-pass" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />

        <div className="row">
          <button onClick={() => void submit()} disabled={busy || !email.trim() || !password}>
            {mode === 'in' ? 'כניסה' : 'יצירת חשבון'}
          </button>
        </div>
        {msg && <div className="notice">{msg}</div>}
      </div>

      <div className="card">
        <p className="muted">
          אפשר גם להמשיך בלי חשבון. במצב זה הנתונים נשמרים רק בדפדפן של המכשיר הזה ולא מסתנכרנים.
        </p>
        <button className="ghost" onClick={onLocal}>המשך במצב מקומי</button>
      </div>
    </section>
  );
}
