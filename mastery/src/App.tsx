import { useEffect, useState } from 'react';
import { useAppState, type SyncStatus } from './store';
import { cloudEnabled, supabase, type Session } from './cloud';
import Home from './pages/Home';
import Practice from './pages/Practice';
import Reflect from './pages/Reflect';
import Learn from './pages/Learn';
import Settings from './pages/Settings';
import Login from './pages/Login';

export type Tab = 'home' | 'practice' | 'reflect' | 'learn' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'בית' },
  { id: 'practice', label: 'תרגול' },
  { id: 'reflect', label: 'שיקוף ויומן' },
  { id: 'learn', label: 'לימוד ומיומנויות' },
  { id: 'settings', label: 'הגדרות' },
];

const SYNC_LABEL: Record<SyncStatus, string> = {
  local: 'מצב מקומי (בלי סנכרון)',
  loading: 'טוענת נתונים מהענן...',
  saving: 'שומרת לענן...',
  synced: 'מסונכרן לענן',
  error: 'בעיית סנכרון',
};

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(!cloudEnabled);
  const [skipCloud, setSkipCloud] = useState(false);
  const [tab, setTab] = useState<Tab>('home');

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  const { state, setState, sync, reset } = useAppState(skipCloud ? null : userId);

  const signOut = async () => {
    reset(); // עוצר כתיבה לענן ומוחק מטמון מקומי לפני ההתנתקות
    setSkipCloud(false);
    await supabase?.auth.signOut();
    setSession(null);
  };

  if (cloudEnabled && !authChecked) {
    return <div className="app"><p className="muted">טוענת...</p></div>;
  }
  if (cloudEnabled && !session && !skipCloud) {
    return (
      <div className="app">
        <header className="top">
          <div className="brand">MASTERY</div>
          <div className="sub">המרחב להתפתחות המקצועית שלי</div>
        </header>
        <Login onLocal={() => setSkipCloud(true)} />
      </div>
    );
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">MASTERY</div>
        <div className="sub">
          המרחב להתפתחות המקצועית שלי · <span className={sync.status === 'error' ? 'warn' : ''}>{sync.status === 'error' && sync.message ? sync.message : SYNC_LABEL[sync.status]}</span>
        </div>
      </header>

      <nav className="tabs" aria-label="ניווט ראשי">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'tab on' : 'tab'}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main>
        {tab === 'home' && <Home state={state} go={setTab} />}
        {tab === 'practice' && <Practice state={state} setState={setState} />}
        {tab === 'reflect' && <Reflect state={state} setState={setState} />}
        {tab === 'learn' && <Learn state={state} setState={setState} />}
        {tab === 'settings' && (
          <Settings
            state={state}
            setState={setState}
            email={session?.user.email ?? null}
            onSignOut={session ? () => void signOut() : undefined}
          />
        )}
      </main>

      <footer className="foot">
        הכלי לתרגול והתייעצות בלבד. אינו תחליף לטיפול נפשי, לייעוץ רפואי או לסופרוויז'ן אנושי.
      </footer>
    </div>
  );
}
