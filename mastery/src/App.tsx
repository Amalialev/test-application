import { useState } from 'react';
import { useAppState } from './store';
import Home from './pages/Home';
import Practice from './pages/Practice';
import Reflect from './pages/Reflect';
import Learn from './pages/Learn';
import Settings from './pages/Settings';

export type Tab = 'home' | 'practice' | 'reflect' | 'learn' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'בית' },
  { id: 'practice', label: 'תרגול' },
  { id: 'reflect', label: 'שיקוף ויומן' },
  { id: 'learn', label: 'לימוד ומיומנויות' },
  { id: 'settings', label: 'הגדרות' },
];

export default function App() {
  const [state, setState] = useAppState();
  const [tab, setTab] = useState<Tab>('home');

  return (
    <div className="app">
      <header className="top">
        <div className="brand">MASTERY</div>
        <div className="sub">המרחב להתפתחות המקצועית שלי</div>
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
        {tab === 'settings' && <Settings state={state} setState={setState} />}
      </main>

      <footer className="foot">
        הכלי לתרגול והתייעצות בלבד. אינו תחליף לטיפול נפשי, לייעוץ רפואי או לסופרוויז'ן אנושי.
      </footer>
    </div>
  );
}
